// Direcional -> analógico esquerdo. Apertado, o direcional manda no eixo dele; o outro continua do analógico.
static class Mapping
{
    public const ushort Dpad = 0x000F;
    public const int Vendor8BitDo = 0x2DC8;

    // vendors: o fabricante em cada posição do XInput, -1 se vazia. Sem 8BitDo na lista vale o primeiro.
    public static int Pick(int[] vendors)
    {
        var ours = System.Array.IndexOf(vendors, Vendor8BitDo);
        return ours >= 0 ? ours : System.Array.FindIndex(vendors, v => v >= 0);
    }

    public static void Stick(ushort buttons, short lx, short ly, out short x, out short y)
    {
        x = (buttons & 4) != 0 ? short.MinValue : (buttons & 8) != 0 ? short.MaxValue : lx;
        y = (buttons & 1) != 0 ? short.MaxValue : (buttons & 2) != 0 ? short.MinValue : ly;
    }
}
