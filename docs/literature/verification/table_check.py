"""Check every Markdown table in the synthesis has a consistent column count; count Section C rows and Section E IDs."""
import re
import sys

path = sys.argv[1]
lines = open(path, encoding="utf-8").read().split("\n")


def ncols(row):
    # split on unescaped pipes
    cells = re.split(r"(?<!\\)\|", row.strip())
    return len(cells) - 2  # leading and trailing empty


bad = []
i = 0
ntables = 0
while i < len(lines):
    if lines[i].lstrip().startswith("|") and i + 1 < len(lines) and re.match(r"^\s*\|[\s\-:|]+\|\s*$", lines[i + 1]):
        ntables += 1
        hdr = ncols(lines[i])
        j = i + 1
        while j < len(lines) and lines[j].lstrip().startswith("|"):
            if ncols(lines[j]) != hdr:
                bad.append((j + 1, hdr, ncols(lines[j]), lines[j][:90]))
            j += 1
        i = j
    else:
        i += 1
print("tables:", ntables, "rows with column mismatch:", len(bad))
for b in bad:
    print(b)

# Section C rows: tables between '## C.' and '## D.'
txt = "\n".join(lines)
c = txt.split("\n## C. ")[1].split("\n## D. ")[0]
crow = [l for l in c.split("\n") if l.startswith("| ") and not l.startswith("| Parameter") and not re.match(r"^\|[\s\-:|]+\|$", l)]
print("Section C parameter rows:", len(crow))
e = txt.split("\n## E. ")[1].split("\n## F. ")[0]
eids = sorted(set(re.findall(r"^\| (E\d+) \|", e, flags=re.M)), key=lambda s: int(s[1:]))
print("Section E table IDs:", len(eids), eids[0], "...", eids[-1], "(+E1 Table 5 block)")
f = txt.split("\n## F. ")[1].split("\n## G. ")[0]
fids = re.findall(r"^\| (F\d+) \|", f, flags=re.M)
print("Section F claim rows:", len(fids))
h = txt.split("\n## H. ")[1]
hids = re.findall(r"^\| (H\d+) \|", h, flags=re.M)
print("Section H conflict rows:", len(hids))
