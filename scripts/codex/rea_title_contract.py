"""Trusted static expectations and bounded, non-executing rendered-title verification."""
from __future__ import annotations

import os
import re
import stat
from pathlib import Path

from rea_web_handoff import Page, BRAND, require

AFFECTED = ("/capital", "/portfolio", "/company", "/security", "/allocation")
UNAFFECTED = ("/", "/payments")
ROUTES = AFFECTED + UNAFFECTED
REGRESSION = "registered title contract: complete branded title and unchanged unbranded metadata"
CHECKS = ("regression", "web-typecheck", "web-lint", "web-node-tests", "web-unit-tests",
          "web-render", "platform-typecheck", "docs-test", "status-test")
MAX_HTML = 2 * 1024 * 1024

def read_regular(root: Path, relative: str, limit: int, *, allow_empty=False) -> bytes:
    """Use directory FDs and no-follow on every component of an untrusted output path."""
    parts = Path(relative).parts
    require(parts and all(x not in ("", ".", "..", "/") for x in parts), "invalid relative path")
    fd = os.open(root, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        for component in parts[:-1]:
            nxt = os.open(component, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=fd)
            os.close(fd)
            fd = nxt
        leaf = os.open(parts[-1], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
        with os.fdopen(leaf, "rb") as stream:
            st = os.fstat(stream.fileno())
            require(stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and (0 if allow_empty else 1) <= st.st_size <= limit,
                    "invalid output file")
            data = stream.read(limit + 1)
            require((0 if allow_empty else 1) <= len(data) <= limit, "output limit")
            return data
    finally:
        os.close(fd)

def expectations(root: Path):
    """Read trusted base source only; never import or execute the helper."""
    layout = read_regular(root, "apps/web/app/layout.tsx", 128 * 1024).decode()
    require(re.search(r"title:\s*\{\s*default:\s*['\"][^'\"]+['\"],\s*template:\s*['\"]%s — Neptlium['\"]", layout),
            "root title template changed")
    owner = read_regular(root, "apps/web/lib/seo.ts", 65536)
    require(owner.count(b"return {\n    title,\n") == 1, "registered source defect changed")
    result = {}
    for route in ROUTES:
        rel = "apps/web/app" + ("" if route == "/" else route) + "/page.tsx"
        directory = root / Path(rel).parent
        if route != "/":
            require(not any((directory / ("layout." + ext)).exists() for ext in ("tsx","ts","js","jsx")),
                    "nested layout changes contract")
        page = read_regular(root, rel, 128 * 1024).decode()
        require(re.search(r"import\s*\{\s*createPageMetadata\s*\}\s*from\s*['\"]@/lib/seo['\"]", page),
                "route is not an exact helper consumer")
        matches = list(re.finditer(r"export const metadata\s*=\s*createPageMetadata\(\{\s*title:\s*(['\"])([^'\"\n]+)\1,\s*description:\s*(['\"])([^'\"\n]+)\3,\s*path:\s*(['\"])(/[^'\"]*)\5,\s*\}\);",page))
        require(len(matches)==1 and matches[0][6] == route, "unsupported title source")
        title=matches[0][2]
        require(len(BRAND.findall(title)) == (1 if route in AFFECTED else 0), "unexpected source branding")
        # Next.js applies templates only to child segments, not the homepage in the root segment.
        baseline=title if route=="/" else title+" — Neptlium"
        result[route]={"baseline":baseline,"candidate":title if route in AFFECTED else baseline}
    return result

def verify_render(output: Path, expected, phase):
    require(phase in ("baseline","candidate") and set(expected)==set(ROUTES), "unexpected render contract")
    for route in ROUTES:
        name = "server/app/" + ("index" if route == "/" else route[1:]) + ".html"
        page = Page(read_regular(output,name,MAX_HTML))
        if len(page.titles)!=1 or page.titles[0]!=expected[route][phase]:
            # Log only bounded title strings, not markup or executable workflow commands.
            observed=page.titles[0][:250] if len(page.titles)==1 else "ambiguous document title"
            print("REA rendered title mismatch:",phase,route,"expected",ascii(expected[route][phase]),"observed",ascii(observed),flush=True)
            raise ValueError("rendered full title mismatch")
        print("REA full rendered title verified:",phase,route,flush=True)
    return tuple(ROUTES)

def exact_helper(original: bytes) -> bytes:
    needle = b"return {\n    title,\n"
    require(original.count(needle)==1, "registered helper changed")
    return original.replace(needle, b"return {\n    title: /\\bNeptlium\\b/i.test(title) ? { absolute: title } : title,\n", 1)
