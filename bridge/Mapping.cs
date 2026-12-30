// Direcional -> analógico esquerdo. Apertado, o direcional manda no eixo dele; o outro continua do analógico.
static class Mapping
{
    public const ushort Dpad = 0x000F;

    public static void Stick(ushort buttons, short lx, short ly, out short x, out short y)
    {
        x = (buttons & 4) != 0 ? short.MinValue : (buttons & 8) != 0 ? short.MaxValue : lx;
        y = (buttons & 1) != 0 ? short.MaxValue : (buttons & 2) != 0 ? short.MinValue : ly;
    }
}
