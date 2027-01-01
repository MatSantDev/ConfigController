// O controle como teclado e mouse: do que foi lido para o que apertar. Não conhece o XInput nem o Windows,
// para ser testado à parte.
// linha: "teclas <velocidade> <esquerdo> <direito> <bit:código,...|->"
// analógico: n = nada, m = mouse, s = rolagem, w = WASD, a = setas
// bits do XInput, mais 0x10000 = LT e 0x20000 = RT. código: o de varredura da tecla (estendida soma 256);
// 513, 514 e 515 são os cliques esquerdo, direito e do meio.
using System;
using System.Collections.Generic;

struct Out { public int dx, dy, wheel, hwheel; }

class Keys
{
    // SoloMs: quanto se espera o outro botão do atalho antes de Menos ou Mais valer sozinho
    const int LT = 0x10000, RT = 0x20000, Trigger = 30, Pause = 0x30, PauseMs = 2000, SoloMs = 100, TapMs = 50;
    const double Dead = 0.10;

    // cima, esquerda, baixo, direita
    static readonly int[] Wasd = { 17, 30, 31, 32 };
    static readonly int[] Arrows = { 328, 331, 336, 333 };

    public bool Paused;

    int[][] buttons = new int[0][];
    char left = 'n', right = 'n';
    int speed = 5;

    readonly List<int> held = new List<int>();
    // o que já estava apertado quando o mapa chegou só vale depois de solto
    int ignored;
    bool fresh;
    long last = -1, pauseSince = -1;
    bool toggled;
    // Menos ou Mais apertado sozinho, e o toque curto que ainda está saindo
    int solo, tap;
    long soloSince, tapUntil;
    // solturas que o Windows recusou
    readonly List<int> owed = new List<int>();
    string loaded;
    double restX, restY, restWheel, restSide;

    public void Load(string line)
    {
        if (line == loaded) return;
        loaded = line;
        var parts = line.Split(' ');
        speed = int.Parse(parts[1]);
        left = parts[2][0];
        right = parts[3][0];
        buttons = parts[4] == "-" ? new int[0][] : Array.ConvertAll(parts[4].Split(','), text => Array.ConvertAll(text.Split(':'), int.Parse));
        fresh = true;
    }

    public void Retry(int code)
    {
        owed.Add(code);
    }

    public void Release(List<int> events)
    {
        foreach (var code in owed) events.Add(-code);
        owed.Clear();
        foreach (var code in held) events.Add(-code);
        held.Clear();
        solo = tap = 0;
        restX = restY = restWheel = restSide = 0;
        last = -1;
        pauseSince = -1;
    }

    public Out Step(Pad pad, long ms, List<int> events)
    {
        var down = pad.buttons | (pad.lt > Trigger ? LT : 0) | (pad.rt > Trigger ? RT : 0);
        var passed = last < 0 ? 0 : Math.Min(ms - last, 50);
        last = ms;

        var both = (down & Pause) == Pause;
        if (!both) { pauseSince = -1; toggled = false; }
        else if (pauseSince < 0) pauseSince = ms;
        else if (!toggled && ms - pauseSince >= PauseMs) { Paused = !Paused; toggled = true; }

        if (fresh) { ignored = down; fresh = false; }
        ignored &= down;

        // os dois juntos são o atalho: nenhum deles vale até ser solto
        if (both) { ignored |= Pause; solo = tap = 0; }
        var menu = down & Pause & ~ignored;
        if (menu != 0)
        {
            if (menu != solo) { solo = menu; soloSince = ms; }
        }
        else
        {
            if (solo != 0 && ms - soloSince < SoloMs) { tap = solo; tapUntil = ms + TapMs; }
            solo = 0;
        }
        if (ms >= tapUntil) tap = 0;

        var want = new List<int>();
        var move = new Out();
        if (!Paused)
        {
            var active = down & ~ignored & ~Pause;
            if (solo != 0 && ms - soloSince >= SoloMs) active |= solo;
            active |= tap;
            foreach (var b in buttons)
                if ((active & b[0]) != 0 && !want.Contains(b[1])) want.Add(b[1]);
            Stick(left, pad.lx, pad.ly, passed, want, ref move);
            Stick(right, pad.rx, pad.ry, passed, want, ref move);
        }

        foreach (var code in held)
            if (!want.Contains(code)) events.Add(-code);
        held.RemoveAll(code => !want.Contains(code));
        foreach (var code in owed)
            if (!want.Contains(code) && !events.Contains(-code)) events.Add(-code);
        owed.Clear();
        foreach (var code in want)
            if (!held.Contains(code)) { events.Add(code); held.Add(code); }
        return move;
    }

    void Stick(char use, short x, short y, long passed, List<int> want, ref Out move)
    {
        if (use == 'w' || use == 'a')
        {
            var keys = use == 'w' ? Wasd : Arrows;
            var pushed = new[] { y > 16384, x < -16384, y < -16384, x > 16384 };
            for (var i = 0; i < 4; i++)
                if (pushed[i] && !want.Contains(keys[i])) want.Add(keys[i]);
            return;
        }
        if (use != 'm' && use != 's') return;
        double fx = x / 32767.0, fy = y / 32767.0;
        var size = Math.Sqrt(fx * fx + fy * fy);
        if (size <= Dead) return;
        var r = Math.Min((size - Dead) / (1 - Dead), 1);
        // curva ao quadrado: perto do centro anda devagar, para mirar
        var reach = r * r * passed / 1000.0 / size;
        if (use == 'm')
        {
            restX += fx * reach * speed * 200;
            restY -= fy * reach * speed * 200;
            move.dx += Whole(ref restX);
            move.dy += Whole(ref restY);
        }
        else
        {
            restWheel += fy * reach * speed * 240;
            restSide += fx * reach * speed * 240;
            move.wheel += Whole(ref restWheel);
            move.hwheel += Whole(ref restSide);
        }
    }

    // a parte inteira sai agora; a fração fica para o próximo passo
    static int Whole(ref double rest)
    {
        var whole = (int)rest;
        rest -= whole;
        return whole;
    }
}
