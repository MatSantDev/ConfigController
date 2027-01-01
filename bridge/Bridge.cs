// Copia o controle real (XInput) para um Xbox 360 virtual (ViGEm), com o direcional no analógico esquerdo,
// e devolve a vibração ao real. No modo teclado e mouse não há virtual: o controle vira teclas (Keys.cs).
// Quem esconde o real é o app (electron/hidhide.mjs); aqui só se guarda como
// desfazer, para o controle voltar mesmo se o app cair: o fim da entrada padrão encerra e desfaz.
//
//   uso: bridge.exe <HidHideCLI.exe> [teclas]
//   saída: "esperando" | "ligado" | "ligado religar" (virtual atrás do real) | "erro <mensagem>"
//   saída: "eixos <lx> <ly> <rx> <ry> <botões>" do controle real, para o desenho da tela
//   saída: "pausado" | "retomado" (teclado e mouse)
//   entrada: "desfaz <argumentos do HidHideCLI>" | "limpo" | "ajuste <direcional 0|1> <lx> <ly> <rx> <ry>"
//           "extras <turbo> <macros>" (ver Engine.cs) | "teclas ..." (ver Keys.cs)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using Nefarius.ViGEm.Client;
using Nefarius.ViGEm.Client.Targets;
using Nefarius.ViGEm.Client.Targets.Xbox360;

static class Bridge
{
    [StructLayout(LayoutKind.Sequential)]
    struct State { public uint packet; public ushort buttons; public byte lt, rt; public short lx, ly, rx, ry; }

    [StructLayout(LayoutKind.Sequential)]
    struct Vibration { public ushort left, right; }

    // o XINPUT_CAPABILITIES ocupa 20 bytes; o fabricante vem logo depois
    [StructLayout(LayoutKind.Explicit, Size = 32)]
    struct Capabilities { [FieldOffset(20)] public ushort vendor; }

    // sem nome na DLL (ordinal 108), a mesma que o SDL usa
    [DllImport("xinput1_4.dll", EntryPoint = "#108")]
    static extern int XInputGetCapabilitiesEx(int one, int i, int flags, out Capabilities c);
    [DllImport("xinput1_4.dll")]
    static extern int XInputGetState(int i, out State s);
    [DllImport("xinput1_4.dll")]
    static extern int XInputSetState(int i, ref Vibration v);
    [DllImport("winmm.dll")]
    static extern int timeBeginPeriod(int ms);

    // o INPUT do Windows em x64: o tipo e, a partir do byte 8, o evento do mouse ou o do teclado
    [StructLayout(LayoutKind.Explicit, Size = 40)]
    struct Input
    {
        [FieldOffset(0)] public int type;
        [FieldOffset(8)] public int dx;
        [FieldOffset(12)] public int dy;
        [FieldOffset(16)] public int data;
        [FieldOffset(20)] public int mouseFlags;
        [FieldOffset(10)] public ushort scan;
        [FieldOffset(12)] public int keyFlags;
    }

    [DllImport("user32.dll")]
    static extern uint SendInput(uint count, Input[] inputs, int size);

    static readonly List<string> undo = new List<string>();
    static volatile bool closed;
    // direcional ligado e a zona morta de cada eixo, em %
    static volatile int[] tune = { 1, 0, 0, 0, 0 };
    // a linha nova de turbo e macros; quem a carrega é o laço principal, dono do motor
    static string extras;
    static readonly Engine engine = new Engine();
    static string mapping;
    static readonly Keys keys = new Keys();
    static readonly List<int> events = new List<int>();
    static readonly Stopwatch clock = Stopwatch.StartNew();

    static int Main(string[] args)
    {
        var reader = new Thread(Read) { IsBackground = true };
        reader.Start();
        try
        {
            if (args.Length > 1 && args[1] == "teclas") RunKeys(); else Run();
            return 0;
        }
        catch (Exception e)
        {
            Console.WriteLine("erro " + e.Message.Replace('\r', ' ').Replace('\n', ' '));
            return 1;
        }
        finally
        {
            Undo(args.Length > 0 ? args[0] : null);
        }
    }

    static void Read()
    {
        string line;
        while ((line = Console.ReadLine()) != null)
        {
            if (line.StartsWith("ajuste "))
            {
                var parts = line.Substring(7).Split(' ');
                if (parts.Length == 5) tune = Array.ConvertAll(parts, int.Parse);
                continue;
            }
            if (line.StartsWith("extras "))
            {
                extras = line;
                continue;
            }
            if (line.StartsWith("teclas "))
            {
                mapping = line;
                continue;
            }
            lock (undo)
            {
                if (line.StartsWith("desfaz ")) undo.Add(line.Substring(7));
                else if (line == "limpo") undo.Clear();
            }
        }
        closed = true;
    }

    static void Undo(string cli)
    {
        lock (undo)
        {
            foreach (var arguments in undo)
            {
                try
                {
                    var info = new ProcessStartInfo(cli, arguments) { UseShellExecute = false, CreateNoWindow = true };
                    using (var process = Process.Start(info)) process.WaitForExit(5000);
                }
                catch (Exception) { }
            }
        }
    }

    static void Rumble(int slot, byte large, byte small)
    {
        var v = new Vibration { left = (ushort)(large * 257), right = (ushort)(small * 257) };
        XInputSetState(slot, ref v);
    }

    static int Vendor(int i)
    {
        State s;
        if (XInputGetState(i, out s) != 0) return -1;
        try
        {
            Capabilities c;
            return XInputGetCapabilitiesEx(1, i, 0, out c) == 0 ? c.vendor : 0;
        }
        catch (EntryPointNotFoundException) { return 0; }
    }

    // o virtual nasce antes de o real ser escolhido: quem chega primeiro ao XInput é o jogador 1
    static IXbox360Controller Plug(ViGEmClient client, FeedbackReceivedHandler feedback, out int own)
    {
        var pad = client.CreateXbox360Controller();
        pad.AutoSubmitReport = false;
        pad.FeedbackReceived += feedback.Handle;
        pad.Connect();
        own = -1;
        // o Windows leva um instante para dar o lugar
        for (var i = 0; i < 30 && own < 0; i++)
        {
            Thread.Sleep(100);
            try { own = pad.UserIndex; }
            catch (Exception) { }
        }
        return pad;
    }

    class FeedbackReceivedHandler
    {
        public volatile int Real = -1;
        public void Handle(object sender, Xbox360FeedbackReceivedEventArgs e)
        {
            var slot = Real;
            if (slot >= 0) Rumble(slot, e.LargeMotor, e.SmallMotor);
        }
    }

    static void Run()
    {
        // sem isto o Sleep curto do Windows dura uns 15 ms
        timeBeginPeriod(1);
        using (var client = new ViGEmClient())
        {
            var feedback = new FeedbackReceivedHandler();
            int own;
            var pad = Plug(client, feedback, out own);
            Console.WriteLine("esperando");
            var reported = "";
            var since = Stopwatch.StartNew();
            try
            {
                while (!closed)
                {
                    State s;
                    var line = Interlocked.Exchange(ref extras, null);
                    if (line != null) engine.Load(line);
                    var real = feedback.Real;
                    if (real < 0)
                    {
                        real = Mapping.Pick(new[] { Vendor(0), Vendor(1), Vendor(2), Vendor(3) }, own);
                        if (real < 0) { Thread.Sleep(500); continue; }
                        feedback.Real = real;
                        // atrás do real o jogo trata o virtual como jogador 2: só religando o controle
                        Console.WriteLine(own > real ? "ligado religar" : "ligado");
                    }
                    if (XInputGetState(real, out s) != 0)
                    {
                        feedback.Real = -1;
                        engine.Reset();
                        pad.ResetReport();
                        pad.SubmitReport();
                        // com o real fora, o virtual é recriado para pegar o lugar 1 antes de ele voltar
                        if (own > 0)
                        {
                            pad.Disconnect();
                            Thread.Sleep(1000);
                            pad = Plug(client, feedback, out own);
                        }
                        Console.WriteLine("esperando");
                        continue;
                    }
                    Copy(s, pad);
                    Report(s, since, ref reported);
                    Thread.Sleep(4);
                }
            }
            finally
            {
                if (feedback.Real >= 0) Rumble(feedback.Real, 0, 0);
                pad.Disconnect();
            }
        }
    }

    static bool Send(Input input)
    {
        return SendInput(1, new[] { input }, Marshal.SizeOf(typeof(Input))) == 1;
    }

    static bool Mouse(int flags, int data, int dx, int dy)
    {
        return Send(new Input { type = 0, mouseFlags = flags, data = data, dx = dx, dy = dy });
    }

    // os eventos de Keys: +código aperta, -código solta
    static void Play()
    {
        foreach (var e in events)
        {
            var code = Math.Abs(e);
            var up = e < 0;
            bool sent;
            if (code >= 513)
            {
                var flag = code == 513 ? 0x2 : code == 514 ? 0x8 : 0x20;
                sent = Mouse(up ? flag * 2 : flag, 0, 0, 0);
            }
            else
            {
                // pelo código de varredura, que os jogos leem
                sent = Send(new Input { type = 1, scan = (ushort)(code & 0xFF), keyFlags = 0x8 | (code > 255 ? 0x1 : 0) | (up ? 0x2 : 0) });
            }
            // recusada (tela de permissão do Windows, PC bloqueado): a soltura é tentada de novo no próximo passo
            if (!sent && up) keys.Retry(code);
        }
        events.Clear();
    }

    static void Release()
    {
        keys.Release(events);
        Play();
    }

    static void RunKeys()
    {
        timeBeginPeriod(1);
        Console.WriteLine("esperando");
        var reported = "";
        var since = Stopwatch.StartNew();
        var real = -1;
        var paused = false;
        try
        {
            while (!closed)
            {
                State s;
                var line = Interlocked.Exchange(ref mapping, null);
                if (line != null) keys.Load(line);
                if (real < 0)
                {
                    real = Mapping.Pick(new[] { Vendor(0), Vendor(1), Vendor(2), Vendor(3) }, -1);
                    if (real < 0) { Thread.Sleep(500); continue; }
                    Console.WriteLine("ligado");
                }
                if (XInputGetState(real, out s) != 0)
                {
                    real = -1;
                    Release();
                    Console.WriteLine("esperando");
                    continue;
                }
                var now = tune;
                var pad = new Pad
                {
                    buttons = s.buttons, lt = s.lt, rt = s.rt,
                    lx = Mapping.Axis(s.lx, now[1]), ly = Mapping.Axis(s.ly, now[2]),
                    rx = Mapping.Axis(s.rx, now[3]), ry = Mapping.Axis(s.ry, now[4])
                };
                var move = keys.Step(pad, clock.ElapsedMilliseconds, events);
                Play();
                if (move.dx != 0 || move.dy != 0) Mouse(0x1, 0, move.dx, move.dy);
                if (move.wheel != 0) Mouse(0x800, move.wheel, 0, 0);
                if (move.hwheel != 0) Mouse(0x1000, move.hwheel, 0, 0);
                if (keys.Paused != paused)
                {
                    paused = keys.Paused;
                    Console.WriteLine(paused ? "pausado" : "retomado");
                }
                Report(s, since, ref reported);
                Thread.Sleep(4);
            }
        }
        finally
        {
            // nenhuma tecla fica apertada depois que a ponte sai
            Release();
        }
    }

    // o controle real para o desenho da tela, no máximo a cada 30 ms
    static void Report(State s, Stopwatch since, ref string reported)
    {
        if (since.ElapsedMilliseconds < 30) return;
        var axes = "eixos " + s.lx + " " + s.ly + " " + s.rx + " " + s.ry + " " + s.buttons;
        if (axes != reported) Console.WriteLine(reported = axes);
        since.Restart();
    }

    static void Copy(State s, IXbox360Controller pad)
    {
        var now = tune;
        var dpad = now[0] != 0;
        var ms = clock.ElapsedMilliseconds;
        var p = new Pad { buttons = s.buttons, lt = s.lt, rt = s.rt, lx = s.lx, ly = s.ly, rx = s.rx, ry = s.ry };
        engine.Filter(ref p, ms);
        short x, y;
        Mapping.Stick(p.buttons, dpad, Mapping.Axis(p.lx, now[1]), Mapping.Axis(p.ly, now[2]), out x, out y);
        if (dpad) p.buttons = (ushort)(p.buttons & ~Mapping.Dpad);
        p.lx = x;
        p.ly = y;
        p.rx = Mapping.Axis(p.rx, now[3]);
        p.ry = Mapping.Axis(p.ry, now[4]);
        engine.Overlay(ref p, ms);
        pad.SetButtonsFull(p.buttons);
        pad.SetSliderValue(Xbox360Slider.LeftTrigger, p.lt);
        pad.SetSliderValue(Xbox360Slider.RightTrigger, p.rt);
        pad.SetAxisValue(Xbox360Axis.LeftThumbX, p.lx);
        pad.SetAxisValue(Xbox360Axis.LeftThumbY, p.ly);
        pad.SetAxisValue(Xbox360Axis.RightThumbX, p.rx);
        pad.SetAxisValue(Xbox360Axis.RightThumbY, p.ry);
        pad.SubmitReport();
    }
}
