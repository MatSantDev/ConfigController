// Copia o controle real (XInput) para um Xbox 360 virtual (ViGEm), com o direcional no analógico esquerdo,
// e devolve a vibração ao real. Quem esconde o real é o app (electron/hidhide.mjs); aqui só se guarda como
// desfazer, para o controle voltar mesmo se o app cair: o fim da entrada padrão encerra e desfaz.
//
//   uso: bridge.exe <HidHideCLI.exe>
//   saída: "esperando" | "ligado" | "erro <mensagem>"
//   entrada: "desfaz <argumentos do HidHideCLI>" | "limpo"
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

    static void Run()
    {
        // sem isto o Sleep curto do Windows dura uns 15 ms
        timeBeginPeriod(1);
        using (var client = new ViGEmClient())
        {
            IXbox360Controller pad = null;
            var real = -1;
            Console.WriteLine("esperando");
            try
            {
                while (!closed)
                {
                    State s;
                    if (pad == null)
                    {
                        // o real é escolhido antes de o virtual existir, para um não ser lido como o outro
                        real = Mapping.Pick(new[] { Vendor(0), Vendor(1), Vendor(2), Vendor(3) });
                        if (real < 0) { Thread.Sleep(500); continue; }
                        var slot = real;
                        pad = client.CreateXbox360Controller();
                        pad.AutoSubmitReport = false;
                        pad.FeedbackReceived += (sender, e) => Rumble(slot, e.LargeMotor, e.SmallMotor);
                        pad.Connect();
                        Console.WriteLine("ligado");
                    }
                    if (XInputGetState(real, out s) != 0)
                    {
                        pad.Disconnect();
                        pad = null;
                        Console.WriteLine("esperando");
                        // o virtual demora a sumir da lista: procurar já poderia pegar ele mesmo
                        Thread.Sleep(1000);
                        continue;
                    }
                    Copy(s, pad);
                    Thread.Sleep(4);
                }
            }
            finally
            {
                if (real >= 0) Rumble(real, 0, 0);
                if (pad != null) pad.Disconnect();
            }
        }
    }

    static void Copy(State s, IXbox360Controller pad)
    {
        short x, y;
        Mapping.Stick(s.buttons, s.lx, s.ly, out x, out y);
        pad.SetButtonsFull((ushort)(s.buttons & ~Mapping.Dpad));
        pad.SetSliderValue(Xbox360Slider.LeftTrigger, s.lt);
        pad.SetSliderValue(Xbox360Slider.RightTrigger, s.rt);
        pad.SetAxisValue(Xbox360Axis.LeftThumbX, x);
        pad.SetAxisValue(Xbox360Axis.LeftThumbY, y);
        pad.SetAxisValue(Xbox360Axis.RightThumbX, s.rx);
        pad.SetAxisValue(Xbox360Axis.RightThumbY, s.ry);
        pad.SubmitReport();
    }
}
