"""Genera noche.css: el modo noche de la plataforma (guía de identidad visual, modo noche).

Lee los estilos de index.html y arma, para cada regla que fija un color de día (texto oscuro, fondo claro, borde claro) sin
adaptarse sola (sin light-dark() ni variables), la misma regla bajo html[data-theme=dark] con el color equivalente de la paleta
nocturna. También traduce los colores escritos en atributos style de index.html y de los scripts (por ejemplo, los cuadraditos de
color de una leyenda). Al final copia los ajustes hechos a mano (herramientas/noche_ajustes.css), que mandan sobre lo generado.

Uso: python herramientas/generar_noche.py            (escribe noche.css)
     python herramientas/generar_noche.py --verificar (falla si noche.css no está al día)
Solo usa la biblioteca estándar, así la prueba puede verificarlo en cualquier máquina."""
import colorsys, glob, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, "noche.css")
AJUSTES = os.path.join(RAIZ, "herramientas", "noche_ajustes.css")

# paleta nocturna de la guía
NOCHE, TINTA, PANEL, SEL, PIZARRA, ACERO = "#081522", "#09233D", "#10263A", "#1B3953", "#34516A", "#7795AE"
MARFIL, TEXTO, NOTA, CELESTE, ORO, MENTA, CORAL = "#FAF8F2", "#E9EEF3", "#B3C6D8", "#83BDE8", "#D4AB55", "#76D7AC", "#FFA697"
AMBAR, VIOLETA = "#F0C36A", "#C9A7EB"
# fondos tintados (avisos, sellos, filas resaltadas) en su versión nocturna
F_AZUL, F_ORO, F_VERDE, F_ROJO, F_VIOLETA = SEL, "#2E2414", "#12362B", "#3A1E22", "#2B2140"

NOMBRES = {"white": "#ffffff", "black": "#000000", "#fff": "#ffffff", "#000": "#000000"}
RE_COLOR = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b")


def rgb(c):
    c = NOMBRES.get(c.lower(), c)
    if c.startswith("#"):
        h = c[1:]
        if len(h) in (3, 4): h = "".join(x * 2 for x in h)
        if len(h) not in (6, 8): return None
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1
        return r, g, b, a
    m = re.match(r"rgba?\(([^)]*)\)", c)
    if not m: return None
    p = [x for x in re.split(r"[\s,/]+", m.group(1).strip()) if x]
    try:
        r, g, b = (float(x) for x in p[:3]); a = float(p[3]) if len(p) > 3 else 1
    except ValueError:
        return None
    return r, g, b, a


def lum(r, g, b):
    f = lambda v: (v / 255) / 12.92 if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)


def tono(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return h * 360, s, l


def familia(h):
    if h < 18 or h >= 335: return "rojo"
    if h < 65: return "oro"
    if h < 170: return "verde"
    if h < 255: return "azul"
    return "violeta"


def texto(c):
    """Color de letra de día (oscuro) → su equivalente nocturno; None si ya es claro o no hace falta."""
    v = rgb(c)
    if not v: return None
    r, g, b, a = v
    if a < .35: return None
    L = lum(r, g, b)
    if L >= .2: return None
    h, s, l = tono(r, g, b)
    if s >= .6 and l >= .18:
        return {"rojo": CORAL, "oro": AMBAR, "verde": MENTA, "azul": CELESTE, "violeta": VIOLETA}[familia(h)]
    return TEXTO if L < .045 else NOTA


def fondo(c):
    """Fondo claro de día → fondo nocturno; None si es oscuro, intermedio o casi transparente."""
    v = rgb(c)
    if not v: return None
    r, g, b, a = v
    if a < .5: return None
    L = lum(r, g, b)
    if L < .6: return None
    h, s, l = tono(r, g, b)
    if s < .3 or l > .965: return PANEL
    return {"rojo": F_ROJO, "oro": F_ORO, "verde": F_VERDE, "azul": F_AZUL, "violeta": F_VIOLETA}[familia(h)]


def borde(c):
    v = rgb(c)
    if not v: return None
    r, g, b, a = v
    return PIZARRA if a >= .3 and lum(r, g, b) >= .45 else None


# ---------------------------------------------------------------------------------------------------------------- CSS
def sin_comentarios(css):
    out, i, n = [], 0, len(css)
    while i < n:
        if css.startswith("/*", i):
            j = css.find("*/", i + 2); i = n if j < 0 else j + 2; continue
        if css[i] in "\"'":
            q = css[i]; j = i + 1
            while j < n and css[j] != q: j += 2 if css[j] == "\\" else 1
            out.append(css[i:j + 1]); i = j + 1; continue
        out.append(css[i]); i += 1
    return "".join(out)


def bloques(css):
    """Divide en (prelude, cuerpo) del primer nivel, respetando llaves anidadas y comillas."""
    i, n, res = 0, len(css), []
    while i < n:
        j = css.find("{", i)
        if j < 0: break
        pre = css[i:j].strip()
        k, depth = j + 1, 1
        while k < n and depth:
            ch = css[k]
            if ch in "\"'":
                q = ch; k += 1
                while k < n and css[k] != q: k += 2 if css[k] == "\\" else 1
            elif ch == "{": depth += 1
            elif ch == "}": depth -= 1
            k += 1
        res.append((pre.split(";")[-1].strip() if not pre.startswith("@") else pre, css[j + 1:k - 1]))
        i = k
    return res


def partir(s, sep=","):
    out, cur, depth, q = [], [], 0, None
    for ch in s:
        if q:
            cur.append(ch); q = None if ch == q else q; continue
        if ch in "\"'": q = ch
        elif ch in "([": depth += 1
        elif ch in ")]": depth -= 1
        if ch == sep and depth == 0: out.append("".join(cur)); cur = []
        else: cur.append(ch)
    out.append("".join(cur))
    return [x.strip() for x in out if x.strip()]


OSC = "[data-theme=dark]"


def selector_noche(sel):
    if "data-theme" in sel or "prefers-color-scheme" in sel: return None
    if re.search(r"::?-webkit-|::selection|::-moz", sel): pass
    m = re.match(r"(:root|html)((?:[.#:\[][^\s>+~]*)?)(.*)$", sel)
    if m: return m.group(1) + m.group(2) + OSC + m.group(3)
    m = re.match(r"(\.ux43)((?:[.:\[#][^\s>+~]*)?)(.*)$", sel)
    if m and (m.group(3) == "" or m.group(3)[0] in " >+~"): return ".ux43" + m.group(2) + OSC + m.group(3)
    if re.match(r"body\b", sel): return ":root" + OSC + " " + sel
    return ":root" + OSC + " " + sel


def declaraciones(cuerpo):
    res = []
    for d in partir(cuerpo, ";"):
        if ":" not in d: continue
        p, v = d.split(":", 1); p = p.strip().lower(); v = v.strip()
        imp = "!important" if re.search(r"!\s*important\s*$", v) else ""
        v = re.sub(r"!\s*important\s*$", "", v).strip()
        if "var(" in v or "light-dark(" in v or "gradient" in v or "url(" in v: continue
        cols = RE_COLOR.findall(v)
        if p in ("color", "fill", "stroke", "-webkit-text-fill-color", "caret-color", "text-decoration-color"):
            if len(cols) == 1 and v.strip() == cols[0]:
                n = texto(cols[0])
                if n: res.append(f"{p}:{n}{imp}")
        elif p in ("background", "background-color"):
            if len(cols) == 1 and (p == "background-color" or v.strip() == cols[0]):
                n = fondo(cols[0])
                if n: res.append(f"background-color:{n}{imp}")
        elif re.match(r"border(-top|-right|-bottom|-left|-block|-inline)?(-color)?$", p) or p in ("outline-color", "column-rule-color"):
            if len(cols) == 1:
                n = borde(cols[0])
                if n:
                    lado = re.match(r"border(-top|-right|-bottom|-left|-block|-inline)?", p)
                    prop = "outline-color" if p == "outline-color" else ("column-rule-color" if p == "column-rule-color" else f"border{lado.group(1) or ''}-color")
                    res.append(f"{prop}:{n}{imp}")
    return res


def recorrer(css, envolturas=()):
    out = []
    for pre, cuerpo in bloques(css):
        if pre.startswith("@"):
            low = pre.lower()
            if low.startswith(("@media", "@supports", "@layer", "@container")):
                if "prefers-color-scheme" in low or "print" in low.split("(")[0]: continue
                out += recorrer(cuerpo, envolturas + (pre,))
            continue  # @font-face, @keyframes, @page…
        if not pre or "{" in cuerpo: continue
        decl = declaraciones(cuerpo)
        if not decl: continue
        sels = [selector_noche(s) for s in partir(pre)]
        sels = [s for s in sels if s]
        if not sels: continue
        out.append((envolturas, ",".join(sels), ";".join(decl)))
    return out


def estilos_de_index():
    html = open(os.path.join(RAIZ, "index.html"), encoding="utf-8").read()
    partes = []
    for m in re.finditer(r"<style([^>]*)>(.*?)</style>", html, re.S):
        if 'id="guia-visual"' in m.group(1): continue  # la capa de la guía ya trae su versión nocturna
        partes.append(m.group(2))
    return html, "\n".join(partes)


def inline(html):
    """Colores escritos en atributos style (index.html y scripts): reglas por atributo, p. ej. [style*="color:#005872"]."""
    textos = [html] + [open(f, encoding="utf-8").read() for f in sorted(glob.glob(os.path.join(RAIZ, "*.js")))]
    vistos = {}
    for t in textos:
        for m in re.finditer(r"style=\\?[\"']([^\"']*)", t):
            for d in partir(m.group(1), ";"):
                if ":" not in d: continue
                p, v = d.split(":", 1); p = p.strip().lower(); v = v.strip()
                if p not in ("color", "background", "background-color") or "$" in v or "var(" in v: continue
                c = RE_COLOR.fullmatch(v)
                if not c: continue
                n = texto(v) if p == "color" else fondo(v)
                if n: vistos[(p, d.split(":", 1)[0].strip() + ":" + v)] = (p, n)
    # la paleta de los gráficos: los cuadraditos de las leyendas llevan el color de la serie
    try:
        est = open(os.path.join(RAIZ, "graficos_estilo.js"), encoding="utf-8").read()
        m = re.search(r"const NOCHE_PAL\s*=\s*\{([^}]*)\}", est)
        if m:
            for dia, noche in re.findall(r'"(#[0-9A-Fa-f]{6})"\s*:\s*"(#[0-9A-Fa-f]{6})"', m.group(1)):
                r, g, bb, _ = rgb(dia); serial = f"rgb({r}, {g}, {bb})"  # así queda el atributo cuando el color se pone desde un script
                for forma in (dia.lower(), dia.upper(), serial):
                    for prop in ("color", "background", "background-color"):
                        for sep in (":", ": "):
                            vistos[(prop, prop + sep + forma)] = ("color" if prop == "color" else "background", noche)
    except OSError:
        pass
    reglas = []
    for (p, txt), (prop, n) in sorted(vistos.items()):
        sel = ":root[data-theme=dark] [style*=\"" + txt.replace('"', '\\"') + "\"]"
        reglas.append(f"{sel}{{{'color' if prop == 'color' else 'background-color'}:{n}!important}}")
    return reglas


def generar():
    html, css = estilos_de_index()
    reglas = recorrer(sin_comentarios(css))
    lineas = ["/* noche.css · generado por herramientas/generar_noche.py a partir de los estilos de index.html; no editar a mano.",
              "   Para corregir algo, agregarlo en herramientas/noche_ajustes.css y volver a generar. */"]
    for env, sel, decl in reglas:
        regla = f"{sel}{{{decl}}}"
        for e in reversed(env): regla = f"{e}{{{regla}}}"
        lineas.append(regla)
    lineas.append("/* colores escritos en atributos style */")
    lineas += inline(html)
    lineas.append("/* ---------- ajustes hechos a mano (herramientas/noche_ajustes.css) ---------- */")
    lineas.append(open(AJUSTES, encoding="utf-8").read().strip() if os.path.isfile(AJUSTES) else "")
    return "\n".join(lineas) + "\n"


def main():
    nuevo = generar()
    if "--verificar" in sys.argv:
        actual = open(SALIDA, encoding="utf-8").read() if os.path.isfile(SALIDA) else ""
        if actual != nuevo:
            print("noche.css no está al día: correr python herramientas/generar_noche.py"); sys.exit(1)
        print("noche.css al día"); return
    open(SALIDA, "w", encoding="utf-8").write(nuevo)
    print(f"noche.css: {nuevo.count(chr(10))} líneas, {len(nuevo.encode()) // 1024} KB")


if __name__ == "__main__":
    main()
