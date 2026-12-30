// Copia o controle real (XInput) para um Xbox 360 virtual (ViGEm), com o direcional no analógico esquerdo,
// e devolve a vibração ao real. Quem esconde o real é o app (electron/hidhide.mjs); aqui só se guarda como
// desfazer, para o controle voltar mesmo se o app cair: o fim da entrada padrão encerra e desfaz.
//
//   uso: bridge.exe <HidHideCLI.exe>
//   saída: "esperando" | "ligado" | "ligado religar" (virtual atrás do real) | "erro <mensagem>"
//   saída: "eixos <lx> <ly> <rx> <ry> <botões>" do controle real, para o desenho da tela
//   entrada: "desfaz <argumentos do HidHideCLI>" | "limpo" | "ajuste <direcional 0|1> <lx> <ly> <rx> <ry>"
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

    static readonly List<string> undo = new List<string>();
    static volatile bool closed;
    // direcional ligado e a zona morta de cada eixo, em %
    static volatile int[] tune = { 1, 0, 0, 0, 0 };

    static int Main(string[] args)
    {
        var reader = new Thread(Read) { IsBackground = true };
        reader.Start();
        try
        {
            Run();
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
                    if (since.ElapsedMilliseconds >= 30)
                    {
                        var axes = "eixos " + s.lx + " " + s.ly + " " + s.rx + " " + s.ry + " " + s.buttons;
                        if (axes != reported) Console.WriteLine(reported = axes);
                        since.Restart();
                    }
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

    static void Copy(State s, IXbox360Controller pad)
    {
        var now = tune;
        var dpad = now[0] != 0;
        short x, y;
        Mapping.Stick(s.buttons, dpad, Mapping.Axis(s.lx, now[1]), Mapping.Axis(s.ly, now[2]), out x, out y);
        pad.SetButtonsFull((ushort)(dpad ? s.buttons & ~Mapping.Dpad : s.buttons));
        pad.SetSliderValue(Xbox360Slider.LeftTrigger, s.lt);
        pad.SetSliderValue(Xbox360Slider.RightTrigger, s.rt);
        pad.SetAxisValue(Xbox360Axis.LeftThumbX, x);
        pad.SetAxisValue(Xbox360Axis.LeftThumbY, y);
        pad.SetAxisValue(Xbox360Axis.RightThumbX, Mapping.Axis(s.rx, now[3]));
        pad.SetAxisValue(Xbox360Axis.RightThumbY, Mapping.Axis(s.ry, now[4]));
        pad.SubmitReport();
    }
}
