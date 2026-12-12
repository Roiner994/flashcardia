/**
 * Paleta de Flashcardia, derivada del logo (docs/identidad/paleta.html).
 *
 * Marca: Tinta #24104F (fondo del ícono), Menta #5EEAD4 (la carta: acción y acierto),
 * Violeta #8B5CF6 (las líneas de movimiento: apoyo) y Sol #F5C542 (racha y logros, poca dosis).
 * Fondos y tarjetas casi neutros con un toque de violeta (variante B, 2026-12-05):
 * el violeta fuerte queda para la marca. El tema oscuro es el principal; el claro está compuesto aparte.
 */

const brandInk = '#24104F';
const brandMint = '#5EEAD4';
const brandViolet = '#8B5CF6';
const brandSun = '#F5C542';

export const Colors = {
    light: {
        text: '#17141F',
        textSecondary: '#5E5A6B',
        background: '#F6F5F8',
        surface: '#FFFFFF',
        surfaceBrand: brandInk, // solo momentos de marca (carta del día)
        surfaceMuted: '#EFEEF3',
        primary: '#6D3FE0', // Violeta hondo: blanco encima 6,1:1
        border: '#E3E1EA',
        error: '#E11D48',
        success: '#0B7A6A',
        info: '#6D3FE0',
        warning: '#A15C07',
        icon: '#5E5A6B',
        tabIconDefault: '#9A97A6',
        tabIconSelected: '#6D3FE0',
        brandInk,
        brandMint,
        brandViolet,
        brandSun,
        onBrandMint: brandInk,
        streak: '#A15C07',
        white: '#ffffff',
    },
    dark: {
        text: '#F5F4F8',
        textSecondary: '#A6A2B3',
        background: '#100E17',
        surface: '#1B1825',
        surfaceBrand: brandInk, // solo momentos de marca (carta del día)
        surfaceMuted: '#2A2633',
        primary: brandViolet,
        border: '#2E2A38',
        error: '#FB7185',
        success: brandMint,
        info: '#B9A3FB',
        warning: brandSun,
        icon: '#A6A2B3',
        tabIconDefault: '#6F6B7C',
        tabIconSelected: brandMint,
        brandInk,
        brandMint,
        brandViolet,
        brandSun,
        onBrandMint: brandInk,
        streak: brandSun,
        white: '#ffffff',
    },
};
