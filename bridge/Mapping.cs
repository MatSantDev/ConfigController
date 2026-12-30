// Direcional -> analógico esquerdo. Apertado, o direcional manda no eixo dele; o outro continua do analógico.
static class Mapping
{
    public const ushort Dpad = 0x000F;
    public const int Vendor8BitDo = 0x2DC8;

    // vendors: o fabricante em cada posição do XInput, -1 se vazia. Sem 8BitDo na lista vale o primeiro.
    // own é o lugar do próprio virtual, que nunca vale como real (-1 se ainda não se sabe).
    public static int Pick(int[] vendors, int own)
    {
        if (own >= 0) vendors[own] = -1;
        var ours = System.Array.IndexOf(vendors, Vendor8BitDo);
        return ours >= 0 ? ours : System.Array.FindIndex(vendors, v => v >= 0);
    }

    // zona morta de um eixo só: abaixo vira zero, acima cresce de 0 até o máximo, sem salto
    public static short Axis(short v, int percent)
    {
        if (percent <= 0) return v;
        var limit = percent * 32767 / 100;
        var size = System.Math.Min(System.Math.Abs((int)v), 32767);
        if (size <= limit) return 0;
        var scaled = (size - limit) * 32767 / (32767 - limit);
        return (short)(v < 0 ? -scaled : scaled);
    }

    public static void Stick(ushort buttons, bool dpad, short lx, short ly, out short x, out short y)
    {
        if (!dpad) buttons = 0;
        x = (buttons & 4) != 0 ? short.MinValue : (buttons & 8) != 0 ? short.MaxValue : lx;
        y = (buttons & 1) != 0 ? short.MaxValue : (buttons & 2) != 0 ? short.MinValue : ly;
    }
}
