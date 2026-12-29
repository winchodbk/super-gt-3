/**
 * Real circuit layouts, generated from open data. Do not edit by hand.
 *
 * path: one pair of characters per step (dx, dy) in metres, each stored as charCode - 78.
 * elev: height above the lowest point in metres, evenly spaced around the lap.
 *
 * Layouts: (c) OpenStreetMap contributors, ODbL (Laguna Seca, Nordschleife, Le Mans, Dunsfold,
 * Montjuic, streets of Santiago de Compostela and Porto) and
 * github.com/bacinger/f1-circuits, MIT (Suzuka, Monaco).
 * Heights: opentopodata.org (NED, EU-DEM, ASTER).
 */
export interface Geo {
  metres: number;
  path: string;
  elev: number[];
}

export const LAGUNA: Geo = {
  metres: 3605,
  path: "C]D\\C]C\\D]C\\C]D\\C]D]D]F^G_G^F^G_F^G_G^G_H_K`L`M`N`N`N`O`O`N`O`O`O`W]]X_O`HZBT=J=H=I<K=K<M<N<O<P<Q<Q<R=W>\\D`J_Q`R_R`R_R`R`S_R`R_R`R_T]XY\\T_P`O`P`O`P`O`P`N`M`M`K`J_J`I_I_I`I_I_I`I_I_I`I_M`R_X]]X_U`P`M`L`L_K`K`J`K_K`K`K`K_L`K`K`K`K_K`K_HX?V>W>V>V>S=S<Q=Q<O<O<N<N<N<N<O<O<O<N<N<M<M<M<P<R<S=T=R<F?<J=IE@K<K<N<O<P<N<L<K=H<E?BA?C=I<N=S<R=S=T=S<S=S=T=S<S=R<L?EC@E>F>F>E>F>E>F>F>E>F?F>E>F>BA>RC\\D]D]D]C\\C]D\\",
  elev: [
    6, 6, 6, 6, 8, 9, 12, 15, 17, 17, 16, 15, 13, 11, 10, 8, 6, 4, 3, 2, 2, 2, 2, 3, 3,
    3, 2, 1, 1, 0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9,
    11, 13, 16, 18, 19, 21, 23, 25, 25, 25, 25, 27, 29, 33, 36, 41, 45, 49, 53, 55, 56, 56, 56, 54, 50,
    46, 42, 38, 33, 29, 25, 22, 18, 16, 14, 12, 11, 9, 8, 9, 10, 11, 11, 10, 8, 7, 6, 6, 6, 6,
  ],
};

export const SUZUKA: Geo = {
  metres: 5818,
  path: "\\_\\_\\_\\_\\_\\_]_\\_\\_\\_\\_[_\\_\\_\\_\\_\\_\\_\\`Y`UcQdKdGbGcDb=\\9T9L:D@>A<B;B<B;B<B<B;A<<B9I8M8N9I;D?>G9H8H9I9E9A=<A:F8K8N8M8J;D=@C;G:L8R8V:U9V9S9L8F9A=;B;D:D:E9G9J8L8N8Q9U:V:X<Z<\\?]?^@_@_@_@_@_@_>\\8R8P8P8P8P8P9MB=I8I9H9I8J9J8J8K8J9J8J8K9J8N8Q8V:W9W:W:L9;E<ZCaCaCaB`BaBaA_?^=\\<[:W9T8Q8P8O8M8K9J9H8H:F9F:E;C<A=@>??>@=C;C;F9F:G9F9E:E:C;>@9F8L8P9R9T;Y?]FcNdUbZa]]_]_\\^\\_]`[_\\`ZaZ`ZaZaXbXbWbXaXcVcVbUcUcUcVbVcVbVcUcVcUbUcUcTdUcUbUcUcUcVbVcUcVcUdOcJcHcFbEbD`CaA_A^?^?^>^?^?_?^?^@`@`BbH_\\_ZcI^?`AbEcJdNdPcTcVbW`[_[^]]_\\^\\_\\_\\`\\_\\_\\_\\_\\_\\_\\_\\_",
  elev: [
    12, 10, 7, 5, 4, 2, 1, 0, 0, 0, 1, 1, 1, 1, 2, 3, 5, 7, 10, 13, 16, 18, 20, 22, 24,
    25, 25, 26, 27, 29, 31, 34, 36, 38, 38, 37, 35, 31, 28, 26, 25, 26, 28, 33, 37, 42, 45, 47, 48, 48,
    47, 45, 43, 41, 39, 37, 35, 33, 31, 30, 30, 31, 33, 34, 35, 34, 33, 31, 30, 29, 29, 30, 30, 31, 32,
    32, 32, 31, 30, 29, 30, 31, 34, 37, 40, 42, 43, 42, 41, 39, 37, 34, 31, 28, 25, 23, 21, 19, 17, 15,
  ],
};

export const MONACO: Geo = {
  metres: 3328,
  path: "L@M@L@M@M@N@N@NAO@O@P@Q@RAR@QAN@O@ZG[K\\M\\M\\L\\L\\L\\L[K\\J[J[J\\J[J\\K[J\\K\\L\\L\\M[J[I[HZH[H[HZI\\J[K\\K\\L\\L\\L[K[IZGYEXDUBSAOAM@J@IAGBCFDDDEHAM@SAUBVCWCVCWCVBVCVCWCVBVCWCVCVBZI[SVYQ\\O[S[WYUZT[WWZGKBDDFCECIBRAZH\\J[I[I\\L[QQ\\M\\M\\N\\M\\M[L\\L\\L\\L\\K\\K[K\\J[I[I[GZG[GZFYEYEYEXDXEYCVBUBUBVBTATATBTATATBTAS@RAS@QAQ@QAQ@Q@P@PBRJ\\EV@OBH@O@P@O@P@PAP@P@P@P@P@P@PAP@P@PAQEYH[H[I[J[K\\L[N\\M\\N\\P\\VYYWXWQ\\Q[P\\P\\Q\\P\\P[R\\P\\EXCUM\\R[S\\S[TZT[VYWYXXXWZU[TYVR[FX@RAQ@Q@O@LEDLAIAECFCGBFBHBIAI@JAKAJ@JAJ@JAK@K@LAL@",
  elev: [
    6, 7, 10, 13, 16, 20, 23, 25, 26, 26, 25, 25, 26, 27, 28, 29, 31, 33, 35, 37, 39, 40, 41, 43, 45,
    47, 49, 50, 50, 49, 48, 46, 45, 43, 41, 39, 36, 34, 31, 30, 28, 27, 24, 20, 14, 9, 5, 3, 5, 8,
    12, 17, 21, 23, 25, 24, 23, 22, 20, 19, 18, 16, 14, 12, 10, 8, 8, 7, 6, 5, 4, 3, 2, 2, 2,
    2, 1, 1, 0, 0, 0, 0, 1, 2, 3, 4, 6, 8, 10, 11, 13, 14, 14, 12, 11, 9, 7, 5, 5, 5,
  ],
};

export const NORDS: Geo = {
  metres: 20769,
  path: "8[7\\8[8\\8[7\\8[8[8\\7[8\\8[8\\8[7\\8\\8[8\\8\\8[8\\8\\8[8\\8\\8\\8\\8\\8\\8\\8[8\\8\\8\\8\\8\\8\\8[8\\8\\8\\8\\8\\8\\8\\8\\8[8\\8\\8\\8\\8\\8\\8\\8[8\\8\\9]:_<`<b>b>b=b>b=b>b=b>c=b>b=b?c@dCeCfBe?c<a<`;`;`<a?cCeDf;_4O5I5U8\\8\\7Y7D9>:>:=;<<;>;>9?8=;6L:_@dBeBeBeAd=a:_8]7Z7Y6X5V4O5I6C7B7B7B7B5F5G4K5K4L4L4M5U6Y5Q6D;=;<A8D6@89>8A;=C6F6=;5H4J4J5J4I5I9?C7L4I4B8:=8?9?9@8?9?9?8@9?8?9?8@9>;=<<=:>:=9>:=:>:>:=9>:>:=:?9E6K4L4K4M4T5X6Y6X6X6W6S4R5R4R4S5P4P4O4L4L4L4K4L5J4J4I5G5G4F6D6D6D6C6C7C6C7D6D6D5E6D6E6D6E6B6A8?9=:<;:>9?7A6C7D6C6C7C8A?9J4T5_;dAfDfDfDfDfDfDfDfCeBc?a<a<b>c?d@c?a<`;`;`;_;a<`<b=c>b>a<`;_;^9[8Y6X6X6W6Y6X6R5M4M4M4O4W6^9c@c?]8U6E6=;I5X7`;a<b=c>b?c>c?b=`;_:^:_;`;a<a<a<a<`<a<_:]9]9]9]8X7T4N4I5H5H4G5H5E6<<5G4O4O6E7A8A8@9>:?<;G5V6a=fCeBeBeBd@b>b=a=^9U5O4U5[7[8\\8\\8`;c?fEgHhPgSgXd[d\\d]c\\c]c]d]a`YeXfc\\eF\\8^:eChIgKhLhLhMhLhMhMhMhQgUgThTgThPeB]9[8Y7T4N4L5N4\\8dAfCfDfDfEgEfFgFgFgGgHhIgHhIgHgIhIgHhIfEd@c?c>c?b>c?c>d@gFgMfX^bUgShPhLhLgLhLhMhNhOhPhOhPhQhSgVgVgXf[d^c_a`ba_c]d\\d\\eYfXfXfXfXfXfXgWgShNhNhMhMhMhMhOhQhQhQhQgQhQhQhQhQgTgUgUgUgUgUgWeYe[c]a_b_c^c\\e[fYeYfYeYgWhPgKhJfEfCdAeBeAd@c?b>c>c>a=a=b<c?fEhIgIhJhJgJhJhKgHgGgGhQa_TgJgBe;_:_9^9]9^<`:_9]9^9]7Z:^Hf[dgTdBX7Y6_;c=b>dAgEfFgFgFgFfFgGhIhKhKgIc?c>b>b>a<_:\\8]8Z7O5J4I5O4[7\\9]8\\8_:dBhLgUeZeZfXgShSgUgVgUfWd[a`]d]c_bd\\eXhShOgTc^_a_b_a_b_b[dShMgEgBeDfDfFgFfJhTg_b``c]fXhSgSfW_bSgQhPhQgQhPhKh@c8\\4R4M4M4M4K4L5K4L4S:^DfGgCe?c>c>b>c@dDfDfFfIhOhRgQhOhLhMhOhPhOhLhCe=b=a9]6X4T5T5T7[;_<`<a<a<a<a@dBeCeCfCfCeAd>c;`:_8[6X8\\:^:_8\\6Y5T5S4S5U5U6W5W6W6W5X6U4T5R4P4N5F8A:=;=:=8@5G4R7Y8]8\\9]8]9\\9^@cOh\\c`b``b^e[fXfXfWgVgWfUgVfWa`\\d\\dYfUgUgSgOhJhFfAe>b:`9\\7Z7[7Z7[8Z7Z7\\8[8\\8[7[8\\8[8\\7[8\\8[8[7\\8[8\\8[7\\",
  elev: [
    201, 201, 203, 204, 206, 208, 212, 217, 223, 228, 232, 237, 242, 245, 247, 246, 244, 244, 247, 253, 259, 265, 269, 274, 278,
    281, 283, 280, 273, 262, 254, 248, 245, 243, 242, 241, 240, 239, 236, 231, 225, 220, 218, 218, 222, 230, 237, 241, 243, 247,
    251, 249, 241, 231, 223, 219, 218, 214, 209, 204, 198, 192, 186, 181, 174, 168, 159, 149, 141, 136, 135, 136, 137, 137, 135,
    132, 129, 126, 126, 125, 123, 120, 119, 118, 117, 111, 104, 99, 95, 87, 75, 62, 52, 46, 42, 38, 31, 23, 13, 5,
    0, 0, 3, 8, 12, 16, 21, 26, 28, 28, 30, 38, 46, 52, 56, 60, 63, 66, 71, 75, 80, 87, 95, 104, 114,
    124, 132, 141, 151, 161, 171, 179, 186, 192, 197, 201, 202, 203, 205, 208, 210, 210, 210, 213, 221, 232, 244, 256, 267, 274,
    277, 276, 272, 266, 259, 253, 247, 240, 231, 222, 215, 208, 204, 205, 207, 210, 213, 214, 210, 204, 199, 198, 199, 202, 202,
    199, 196, 192, 190, 189, 188, 188, 190, 194, 197, 199, 202, 205, 208, 209, 211, 215, 218, 217, 216, 214, 211, 208, 204, 202,
  ],
};

export const LEMANS: Geo = {
  metres: 13628,
  path: "O2O2O2O2O2O2O2O2O2O2O2P2Q3S2S3T2T3V3W4W3Y4[6^7c;e?f?f?f@f?_:I3K2b;f?e?f?e?f?d=a9^7]7a9c<gBhCjIjLjMjMiKhCa9Y5P2Q2X4a:d=d=e>g@gChDiDhDhDiFhUg\\f\\f]e^e^c_cabb`c_d^f]e]f]f\\e]f]f]e]f]f]f[f[gZgYhXhWiVhWiViWhWiVhWiViWhViWiVhWiViWhViWiWhViWiVhWiWhViWiVhWiViWhWiViWhViWhWiViWhViWiWhViWhViWiVhWiViViJi=dIiXhcac`bb[fXhViWiWhViWiVhWiViWhWiVhWiWiVhWiWhViWiWhViWiVhWiVhWiWiVhWiViWhViWiVhWiViWhViWiVhWiViWhWiVhWiViWhWiViWhViWhViWiWhViWiVhWiWiVh]eg[gY]eLjGiGiLjSiWiVhWiViWhWiViTiRjRiOjPjPjPjPjOjPjPjOjPjPjOjPjPiOjPjPjOjPjOjPjPjOjPjOjPjOjPjOjPiOjPjOjPjOjPjOjMjJjFiGiGiFh7Y3G3F3G3F3G3G3F3G3G3F3G3G3F3G3F3G3G3F3G3G3F3G3G3F3F4E4D5B5A5A5A5B5A5A5A6B5A5A5A5B5A5A5A5B6A5@7?7=8>7=8>7=8=7>8=7=8>7=8=7>8<8=9<8=8<9<9;=8C5F3F3E3F4B55C2S4X4X4X4Y4X4X4X4X4Y3NE4G3H3G3H2G3H3H3G3H2G3H3G3H2H3G3H3G2H3F3E4C4B5B5A5A5B5A5A5B5A5B5B5B4B5B5A5@6?6>7=8>7>7?6@6B5C4J3O2T2Y5^7a9a:a9a:^7X4S2N2L2K3L2I2E4>7::9<9<<8A6F3K2O2U3Z5_7b;c<b:[5U3M2J3K2J2I3J2J2L2Q3R2R2O2I3G3G3F3G3F3G3G3F3G3G3F3G3F3G3G3=86AA5I3I2F45BI4P2O2O2N2O2",
  elev: [
    9, 12, 14, 16, 19, 21, 24, 27, 29, 31, 33, 32, 31, 30, 29, 28, 27, 25, 23, 21, 18, 15, 12, 11, 10,
    10, 10, 10, 10, 10, 10, 9, 8, 8, 7, 6, 5, 5, 5, 4, 5, 5, 6, 6, 7, 8, 9, 10, 10, 10,
    10, 10, 9, 9, 9, 9, 10, 10, 11, 12, 13, 14, 14, 15, 16, 17, 18, 20, 21, 22, 22, 22, 22, 21, 21,
    21, 22, 22, 23, 24, 25, 25, 25, 24, 23, 21, 20, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 8, 7,
    7, 6, 6, 5, 5, 4, 4, 3, 3, 4, 4, 4, 4, 4, 2, 1, 1, 0, 0, 0, 0, 1, 1, 2, 3,
    3, 4, 5, 6, 8,
  ],
};

export const AIRFIELD: Geo = {
  metres: 2850,
  path: "?T?S?T?S?T?S?T?S?T?T?S>R?S>Q?Q>P>P>O>N>N>N>N>M>N>O>Q?R?T@U@WBXBXCZK^O^S]W[ZX\\V]T\\U]T]U\\U^Q^M^M^M^N]Q]UV[N^I]BY?S>O>O>N>N>N?S?T?T@T?T?U?T@T?T?T?T?T@U?T?T?T@T?U?T?T@T?U?T?T@UE[I]CX?L@EDBH?M>R?T?WAZCYBYCZCZDZCZCZDZCZCZDZCZCYDZCZCZCYCZCZCZD]H]J^L^M^N^O^R\\U]U\\U]T\\U]U\\U]T\\U]U\\T]U]S^P^P^M^L]K]H]G]H\\H]G]H\\H]G]H\\G]H]G\\H]G]H\\G]H[EZCWAU@S>L>I?H?I?H?I?H?CC>L?S?T?S",
  elev: [
    4, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5, 5, 4, 3, 2, 2, 1, 0, 0,
    0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
    2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 2, 2, 1, 1, 1, 0, 1, 1, 1, 1, 2,
    2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4,
  ],
};

export const SANTIAGO: Geo = {
  metres: 2518,
  path: "ANAMANAMANAMAMDFGCHCKALAIBDGAMAPAOANBJDFEEEEEDEDFEEDGCGCGCGCGCGCGCHCGCGCGCGCGCGCGCHCHCHBIBLAMAMAPAVGWWTYUYYT[O[KZJZIZIZIZIZJZI[IZIZJZIZJ[KZJ[K[L[MZN[QZTYS[RZLSCNAHBIBKBKALALALAMAMBOAOAOAOAPAOAPAOASD[KYIZGZJ[L[LZL[L[L[L[KZL[K[M[PZRZR[QZR[RYUZSZRZRZSZSZTXVYVXVWVXWWWWWWXUYQZN[N[N[N[M[N[L[K[KZJ[IZJZIZJZIZIZJ[IZKZJ[KZK[KZJ[K[KZK[KZJ[JZIZJZHZIZGYFXEWCVCUCTCUCTBUCUCUCTCUCTCUBUCTCUCTBSARBQAP",
  elev: [
    26, 25, 24, 24, 23, 22, 21, 20, 20, 19, 19, 19, 18, 18, 18, 17, 16, 15, 14, 12, 10, 8, 6, 4, 3,
    2, 1, 1, 0, 0, 0, 0, 1, 3, 6, 8, 12, 15, 18, 21, 23, 25, 27, 27, 28, 27, 27, 26, 26, 25,
    24, 24, 25, 26, 28, 30, 33, 36, 39, 42, 44, 45, 46, 46, 45, 44, 43, 41, 40, 38, 37, 36, 36, 35, 35,
    34, 34, 34, 34, 34, 33, 33, 33, 32, 32, 32, 32, 32, 32, 31, 31, 30, 30, 29, 29, 28, 28, 28, 27, 27,
  ],
};

export const BARCELONA: Geo = {
  metres: 3751,
  path: "[R\\R\\Q[Q\\Q\\P[Q\\P\\O\\O\\N\\O\\O\\N\\N\\N\\M\\M\\L\\L[K\\K\\K[K\\J[I[J[H[I[H[HZHZG[GZGZGYFZGYFZEYEYFWDFE@NAQASAR@R@P@M@LAJAICFDDECHAHAHBGBFCECDCEDEDDCEDGBP@YF\\N[R[UZUYUZWXWYVYWYWZU\\Q[L[HXDUBSAQAO@N@N@N@P@P@Q@PAN@HABG@L@M@N@N@N@M@M@LAJAJ@IAK@K@L@N@O@PAP@NAGFCGBHBHAHAGBHAHBGBHAHAHBHAGBHAHBGBBHASAUBTATATBTATBUATBTATATBTCWATASBUBTAUBTAUBTBUATCVDXGZJ\\L\\L[L\\L\\J\\I[HZEYEXBVATAR@Q@N@LAL@L@M@M@N@O@P@QARASASBUBVCWDXFYFYGZH[I[K\\J[J\\J[J[J\\L\\M\\O\\P\\R[P\\I[I[J[M\\N\\R\\S[S[WYWXYWYV[UZT[R\\R\\Q\\O\\O\\M\\L[K\\K[J[H[HZGZGZFYFYFZFYFYFZF[H[H[J[J\\L\\K\\L\\M\\M\\N\\N\\P[P\\Q\\Q[Q\\R[R\\R",
  elev: [
    47, 49, 50, 52, 53, 56, 57, 59, 60, 61, 61, 62, 63, 63, 62, 61, 60, 58, 56, 54, 52, 50, 47, 44, 41,
    37, 34, 31, 30, 29, 29, 29, 29, 28, 25, 22, 19, 16, 13, 11, 10, 10, 9, 10, 9, 9, 8, 7, 6, 5,
    4, 3, 2, 1, 1, 1, 0, 0, 0, 0, 0, 1, 2, 4, 6, 9, 11, 13, 15, 16, 18, 19, 21, 22, 23,
    24, 26, 27, 29, 30, 31, 30, 29, 27, 27, 28, 29, 31, 33, 35, 37, 39, 41, 42, 42, 43, 43, 44, 45, 46,
  ],
};

export const PORTO: Geo = {
  metres: 7255,
  path: "W`W`W`W`V`V`VaSaRaPbObLbJbHaF`E`D_D_D_C`E_IbOaTaZ_^Z`UaSbSaRbSaRbRaSbRaSaT`W`WaUaRbSaRbRaRbSaRbRaSbRaRbSaRbRaSbRaSbRaRbSaRbRaSbRaRbSaRbSaRbRaSbRaRbSaRbRaSbRaRbSaRbRaSbRaRbSaRbRaSbRaRbRaSbRbRaRbSaRbRaSbRaSbRaQbObLbObRaRbRaSbRaRbSaRbSaRbRaSbRaRbSaRbRaSbRaRbSaRbRbQaJ]AZ>Y=X=Y=X=Y=Y=Y=Y>Y=X=Y=Y=Y>X=Y=Y=X=Y=Y=X=Y=Y=X>Y=Y=X=Y=Y=X=Y=X=Y=Y=Y>X=Y=Y=Y=Y>Y=X=U;K;@@>B>C=C=B>C=C>C=C>B>B>B?AA?B>E<G;J;K:M:M:M:M:M:M:M:M:M:L:J;I:F<F<D=C=C=C=D=C=C>B=C>D=C=D=C=C=C=C=D>C=C=C=C>A??@=D<E;H;I:I;J:K:L:P;R;U=X>[A\\B_E_FaF`GaF`GaF`GaF`E`B^@\\=Y<W<V;V<U;U<V<W=X=Y>Z>ZB^D_E`D_C_A^@\\?[?Z>[?[>Z?[?\\?[@\\@\\@\\@]@\\@\\@]@\\@\\?[>[>Y<X<V;U;T;R:R;R:R:R;R:Q:R;R:Q:O:M;K;G<F<D=C=D=C>C=C=D=C=C=D=C=C>C=D=C=C=D=D;G:N;Q:N:N:O:P:O:P:P:O:P:O:P:O:P:P;P:S=XA]IaPbSaV`W`",
  elev: [
    2, 1, 0, 0, 0, 1, 2, 3, 5, 7, 9, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 19, 20, 21,
    21, 22, 23, 24, 26, 27, 28, 30, 32, 34, 36, 39, 41, 43, 44, 46, 48, 50, 52, 54, 57, 59, 61, 62, 63,
    63, 63, 63, 63, 62, 62, 63, 63, 64, 65, 66, 67, 67, 67, 66, 65, 63, 62, 61, 60, 59, 58, 57, 55, 52,
    49, 45, 42, 39, 35, 32, 29, 27, 25, 23, 21, 20, 19, 18, 16, 15, 15, 14, 13, 12, 11, 10, 8, 6, 4,
  ],
};
