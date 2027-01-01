// Prova a ponte de ponta a ponta, sem controle: um virtual faz o papel do real. Precisa do ViGEmBus e não
// pode haver outro controle ligado.
//   uso: e2e.exe <bridge.exe>
using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using Nefarius.ViGEm.Client;
using Nefarius.ViGEm.Client.Targets;
using Nefarius.ViGEm.Client.Targets.Xbox360;

static class E2E
{
    [StructLayout(LayoutKind.Sequential)]
    struct State { public uint packet; public ushort buttons; public byte lt, rt; public short lx, ly, rx, ry; }
    [StructLayout(LayoutKind.Sequential)]
    struct Vibration { public ushort left, right; }

    [DllImport("xinput1_4.dll")]
    static extern int XInputGetState(int i, out State s);
    [DllImport("xinput1_4.dll")]
    static extern int XInputSetState(int i, ref Vibration v);

    static readonly BlockingCollection<string> lines = new BlockingCollection<string>();

    static void Check(bool ok, string what)
    {
        Console.WriteLine((ok ? "ok      " : "FALHOU  ") + what);
        if (!ok) throw new Exception(what);
    }

    static void Expect(string line)
    {
        string got;
        var found = lines.TryTake(out got, 15000);
        Check(found && got == line, "a ponte diz \"" + line + "\" (veio: " + got + ")");
    }

    // o Windows leva um instante para dizer o lugar de um controle novo
    static int SlotOf(IXbox360Controller pad)
    {
        for (var i = 0; ; i++)
        {
            try { return pad.UserIndex; }
            catch (Exception) { if (i >= 50) throw; Thread.Sleep(100); }
        }
    }

    static int Other(int mine)
    {
        State s;
        for (var i = 0; i < 4; i++) if (i != mine && XInputGetState(i, out s) == 0) return i;
        return -1;
    }

    static int Main(string[] args)
    {
        var marker = Path.Combine(Path.GetTempPath(), "ponte-desfez.txt");
        File.Delete(marker);
        Process bridge = null;
        try
        {
            using (var client = new ViGEmClient())
            {
                var real = client.CreateXbox360Controller();
                var large = 0;
                real.FeedbackReceived += (sender, e) => { if (e.LargeMotor > large) large = e.LargeMotor; };
                real.Connect();
                Thread.Sleep(3000);
                var slot = SlotOf(real);
                real.SetButtonsFull(0x1001); // direcional para cima e A
                real.SetAxisValue(Xbox360Axis.RightThumbX, 1234);
                real.SubmitReport();

                // no lugar do HidHideCLI vai o cmd, para ver o desfazer rodar
                bridge = Process.Start(new ProcessStartInfo(args[0], "\"" + Environment.GetEnvironmentVariable("ComSpec") + "\"")
                    { UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true });
                bridge.OutputDataReceived += (sender, e) => { if (e.Data != null && !e.Data.StartsWith("eixos ")) lines.Add(e.Data); };
                bridge.BeginOutputReadLine();
                Expect("esperando");
                // o real chegou primeiro: o virtual ficou atrás e a ponte pede para religar
                Expect("ligado religar");
                Thread.Sleep(1000);

                var output = Other(slot);
                Check(output >= 0, "o controle virtual da ponte apareceu");
                State s;
                XInputGetState(output, out s);
                Check(s.ly == short.MaxValue, "o direcional para cima leva o analógico esquerdo para cima: " + s.ly);
                Check(s.buttons == 0x1000, "o direcional some dos botões e o A passa: " + s.buttons);
                Check(s.rx == 1234, "o analógico direito passa: " + s.rx);

                // zona morta no eixo de cima/baixo e direcional desmarcado, com o jogo "aberto"
                real.SetButtonsFull(0x0001);
                real.SetAxisValue(Xbox360Axis.LeftThumbX, short.MaxValue);
                real.SetAxisValue(Xbox360Axis.LeftThumbY, 3000);
                real.SubmitReport();
                bridge.StandardInput.WriteLine("ajuste 0 0 20 0 0");
                Thread.Sleep(500);
                XInputGetState(output, out s);
                Check(s.lx == short.MaxValue && s.ly == 0, "direita um pouco para cima vira direita: " + s.lx + "," + s.ly);
                Check(s.buttons == 0x0001, "com o direcional desmarcado ele passa como direcional: " + s.buttons);

                // turbo no A e uma macro no LB que aperta o B
                real.SetAxisValue(Xbox360Axis.LeftThumbX, 0);
                real.SetAxisValue(Xbox360Axis.LeftThumbY, 0);
                real.SetButtonsFull(0);
                real.SubmitReport();
                bridge.StandardInput.WriteLine("extras 4096:10 256:h:0:5000.8192.127.127.127.127");
                Thread.Sleep(300);
                real.SetButtonsFull(0x1100);
                real.SubmitReport();
                var on = 0;
                var off = 0;
                for (var i = 0; i < 40; i++)
                {
                    Thread.Sleep(13);
                    XInputGetState(output, out s);
                    if ((s.buttons & 0x1000) != 0) on++; else off++;
                }
                Check(on > 0 && off > 0, "o turbo pulsa o A: " + on + " apertado, " + off + " solto");
                Check((s.buttons & 0x2100) == 0x2000, "a macro aperta o B e esconde o LB: " + s.buttons);
                bridge.StandardInput.WriteLine("extras - -");

                var v = new Vibration { left = 65535 };
                XInputSetState(output, ref v);
                Thread.Sleep(1000);
                Check(large > 0, "a vibração do jogo chega ao controle real: " + large);

                real.Disconnect();
                Expect("esperando");

                // religado, o virtual já está na frente (jogador 1)
                Thread.Sleep(4000);
                real = client.CreateXbox360Controller();
                real.Connect();
                Expect("ligado");
                var again = SlotOf(real);
                Check(again > 0, "o controle religado entra atrás do virtual: " + again);
                Check(XInputGetState(0, out s) == 0, "o virtual ficou no lugar 1");
                real.Disconnect();
                Expect("esperando");

                bridge.StandardInput.WriteLine("desfaz /c echo ok> \"" + marker + "\"");
                bridge.StandardInput.Close();
                Check(bridge.WaitForExit(15000), "a ponte sai quando a entrada fecha");
                Check(File.Exists(marker), "e roda o que ficou para desfazer");
            }
            return 0;
        }
        catch (Exception e)
        {
            Console.WriteLine(e.Message);
            return 1;
        }
        finally
        {
            if (bridge != null && !bridge.HasExited) bridge.Kill();
        }
    }
}
