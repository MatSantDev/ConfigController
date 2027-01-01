// Turbo e macros sobre o que foi lido do controle. Não conhece o XInput nem o ViGEm, para ser testado à parte.
// linha: "extras <turbo> <macros>"; turbo "botão:hz,..."; macros "gatilho:modo:intervalo:ms.botões.lx.ly.rx.ry;...|..."
// modo: o = uma vez, h = enquanto segura, t = liga e desliga. "-" = nenhum.
// botões: os bits do XInput, mais 0x10000 = LT e 0x20000 = RT. Analógicos de 0 a 255, centro 127, y 0 = cima.
using System;

struct Pad { public ushort buttons; public byte lt, rt; public short lx, ly, rx, ry; }

class Engine
{
    const int LT = 0x10000, RT = 0x20000, Pressed = 30;

    class Turbo { public int mask, hz; public long since = -1; }
    class Macro
    {
        public int trigger, interval;
        public char mode;
        public int[][] steps;
        public long start = -1;
        // começa como apertado: um ajuste novo com o botão segurado não dispara
        public bool was = true;
    }

    Turbo[] turbos = new Turbo[0];
    Macro[] macros = new Macro[0];
    int hidden;

    public void Load(string line)
    {
        var parts = line.Split(' ');
        turbos = parts[1] == "-" ? new Turbo[0] : Array.ConvertAll(parts[1].Split(','), text =>
        {
            var f = text.Split(':');
            return new Turbo { mask = int.Parse(f[0]), hz = int.Parse(f[1]) };
        });
        macros = parts[2] == "-" ? new Macro[0] : Array.ConvertAll(parts[2].Split('|'), text =>
        {
            var f = text.Split(':');
            var steps = Array.ConvertAll(f[3].Split(';'), step => Array.ConvertAll(step.Split('.'), int.Parse));
            return new Macro { trigger = int.Parse(f[0]), mode = f[1][0], interval = int.Parse(f[2]), steps = steps };
        });
        Reset();
    }

    public void Reset()
    {
        hidden = 0;
        foreach (var t in turbos) t.since = -1;
        foreach (var m in macros) { m.start = -1; m.was = true; }
    }

    // antes da zona morta e do direcional: lê os gatilhos, esconde os botões deles e pulsa o turbo
    public void Filter(ref Pad pad, long ms)
    {
        var held = pad.buttons | (pad.lt > Pressed ? LT : 0) | (pad.rt > Pressed ? RT : 0);
        foreach (var m in macros)
        {
            var full = (held & m.trigger) == m.trigger;
            if (full && !m.was)
            {
                if (m.mode == 't' && m.start >= 0) m.start = -1;
                else if (m.start < 0) m.start = ms;
            }
            if (!full && m.mode == 'h') m.start = -1;
            if (full) hidden |= m.trigger;
            m.was = full;
        }
        hidden &= held;

        var off = hidden;
        foreach (var t in turbos)
        {
            if ((held & ~hidden & t.mask) == 0) { t.since = -1; continue; }
            if (t.since < 0) t.since = ms;
            // apertado na primeira metade de cada volta
            if ((ms - t.since) * t.hz * 2 / 1000 % 2 != 0) off |= t.mask;
        }
        pad.buttons = (ushort)(pad.buttons & ~off);
        if ((off & LT) != 0) pad.lt = 0;
        if ((off & RT) != 0) pad.rt = 0;
    }

    // por último: o que as macros apertam vai por cima do que a pessoa faz
    public void Overlay(ref Pad pad, long ms)
    {
        foreach (var m in macros)
        {
            if (m.start < 0) continue;
            long total = 0;
            foreach (var s in m.steps) total += s[0];
            var period = total + m.interval;
            var at = ms - m.start;
            if (total == 0 || (m.mode == 'o' && at >= total)) { m.start = -1; continue; }
            at %= period;
            // no intervalo entre repetições
            if (at >= total) continue;
            var i = 0;
            while (at >= m.steps[i][0]) at -= m.steps[i++][0];
            Press(ref pad, m.steps[i]);
        }
    }

    static void Press(ref Pad pad, int[] step)
    {
        var keys = step[1];
        pad.buttons = (ushort)(pad.buttons | (keys & 0xFFFF));
        if ((keys & LT) != 0) pad.lt = 255;
        if ((keys & RT) != 0) pad.rt = 255;
        if (step[2] != 127 || step[3] != 127) { pad.lx = Axis(step[2]); pad.ly = Axis(255 - step[3]); }
        if (step[4] != 127 || step[5] != 127) { pad.rx = Axis(step[4]); pad.ry = Axis(255 - step[5]); }
    }

    // 0..255 do passo para o analógico; no y já chega invertido, e o 128 dele é o centro
    static short Axis(int v)
    {
        if (v == 127 || v == 128) return 0;
        return (short)Math.Round((v - 127.5) / 127.5 * 32767);
    }
}
