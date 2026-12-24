"""Turn a Default Admin template into rough static HTML for an AX-tree check.

Usage: python3 -I twig2html.py <template> > out.html

Keeps every branch of if/else (so both nav variants in toolbar.html.twig
appear), drops comments and control tags, turns attribute-object calls such
as addClass() and setAttribute() into literal attributes, and replaces other
print tags with placeholder text. Good enough to compare before/after markup,
not a Twig renderer.
"""
import re
import sys

src = open(sys.argv[1], encoding='utf-8').read()
src = re.sub(r'\{#.*?#\}', '', src, flags=re.S)
src = re.sub(r'\{%.*?%\}', '', src, flags=re.S)


def attrs_call(m):
    expr = m.group(2)
    out = []
    classes = []
    for args in re.findall(r"addClass\(([^)]*)\)", expr):
        classes += re.findall(r"'([^']+)'", args)
    if classes:
        out.append('class="%s"' % ' '.join(classes))
    for name, value in re.findall(r"setAttribute\('([^']+)',\s*([^)]+)\)", expr):
        value = value.strip().strip("'")
        out.append('%s="%s"' % (name, 'heading-id' if value == 'heading_id' else value))
    return m.group(1) + (' ' + ' '.join(out) if out else '')


# Attribute objects printed straight after a tag name: <nav{{ ... }}>
src = re.sub(r'(<[a-z0-9]+)\{\{(.*?)\}\}', attrs_call, src, flags=re.S)
# Dynamic heading level: <{{ pagination_heading_level }}> -> <h4>
src = re.sub(r'<(/?)\{\{\s*pagination_heading_level\s*\}\}', r'<\1h4', src)
# Print tags inside attribute values.
src = re.sub(r'="\{\{\s*heading_id\s*\}\}"', '="heading-id"', src)
src = re.sub(r'"\{\{[^}]*\}\}"', '"x"', src)
# Remaining print tags become placeholder text.
src = re.sub(r'\{\{.*?\}\}', 'Text', src, flags=re.S)

print('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
      '<title>fixture</title></head><body>%s</body></html>' % src)
