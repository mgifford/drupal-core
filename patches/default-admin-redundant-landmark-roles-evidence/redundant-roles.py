"""List role attributes that repeat an element's implicit ARIA role.

Usage: python3 -I redundant-roles.py <drupal root>

Scans core/ templates (.twig), PHP and JS. Opening tags may span lines.
Prints one line per hit: file:line  element  role  note.
"""
import os
import re
import sys

root = sys.argv[1]

# element -> implicit role (W3C ARIA in HTML, element-to-role table).
IMPLICIT = {
    'nav': 'navigation', 'main': 'main', 'aside': 'complementary',
    'header': 'banner', 'footer': 'contentinfo', 'form': 'form',
    'button': 'button', 'ul': 'list', 'ol': 'list', 'li': 'listitem',
    'table': 'table', 'article': 'article', 'section': 'region',
    'dialog': 'dialog', 'img': 'img', 'hr': 'separator', 'menu': 'list',
    'h1': 'heading', 'h2': 'heading', 'h3': 'heading', 'h4': 'heading',
    'h5': 'heading', 'h6': 'heading', 'tbody': 'rowgroup', 'thead': 'rowgroup',
    'tr': 'row', 'th': 'columnheader', 'td': 'cell', 'select': 'combobox',
    'textarea': 'textbox', 'output': 'status', 'progress': 'progressbar',
    'fieldset': 'group', 'details': 'group', 'search': 'search',
}
NOTES = {
    ('header', 'banner'): 'redundant only at page level; inside article/section a header is not a banner',
    ('footer', 'contentinfo'): 'redundant only at page level; inside article/section a footer is not contentinfo',
    ('ul', 'list'): 'often deliberate: restores list semantics in Safari/VoiceOver when list-style is none',
    ('ol', 'list'): 'often deliberate: restores list semantics in Safari/VoiceOver when list-style is none',
    ('section', 'region'): 'section maps to region only when it has an accessible name',
    ('form', 'form'): 'form maps to form only when it has an accessible name',
    ('select', 'combobox'): 'implicit role is listbox when multiple or size > 1',
}

TAG = re.compile(r'<([a-zA-Z][a-zA-Z0-9]*)\b([^<>]*?)>', re.S)
ROLE = re.compile(r'''\brole\s*=\s*["']([a-z ]+)["']''')
# Twig: <nav{{ attributes.setAttribute('role', 'navigation') }}> and create_attribute({'role': ...})
TWIG_SET = re.compile(r'''<([a-zA-Z][a-zA-Z0-9]*)\b[^<>]*?setAttribute\(\s*['"]role['"]\s*,\s*['"]([a-z]+)['"]''', re.S)
# PHP render arrays and JS: role set next to a known tag name, checked by hand.
LOOSE = re.compile(r'''['"]role['"]\s*(?:=>|:|,)\s*['"](navigation|main|banner|contentinfo|complementary|form|button|list|listitem|region|article|dialog|heading|search)['"]''')

hits = []
for base, dirs, files in os.walk(os.path.join(root, 'core')):
    dirs[:] = [d for d in dirs if d not in ('node_modules', 'vendor', 'tests', 'assets')]
    for name in files:
        if not name.endswith(('.twig', '.php', '.module', '.inc', '.theme', '.js')):
            continue
        if name.endswith('.min.js'):
            continue
        path = os.path.join(base, name)
        try:
            text = open(path, encoding='utf-8').read()
        except (UnicodeDecodeError, OSError):
            continue
        rel = os.path.relpath(path, root)
        line_of = lambda pos: text.count('\n', 0, pos) + 1
        if name.endswith('.twig'):
            for m in TAG.finditer(text):
                tag, attrs = m.group(1).lower(), m.group(2)
                r = ROLE.search(attrs)
                if r and IMPLICIT.get(tag) == r.group(1).strip():
                    label = 'aria-label' in attrs or 'aria-labelledby' in attrs
                    hits.append((rel, line_of(m.start()), tag, r.group(1), 'labelled' if label else '', NOTES.get((tag, r.group(1)), '')))
            for m in TWIG_SET.finditer(text):
                tag, role = m.group(1).lower(), m.group(2)
                if IMPLICIT.get(tag) == role:
                    hits.append((rel, line_of(m.start()), tag, role, 'via setAttribute', NOTES.get((tag, role), '')))
        else:
            for m in LOOSE.finditer(text):
                hits.append((rel, line_of(m.start()), '?', m.group(1), 'code: check element', ''))

for h in sorted(hits):
    print('\t'.join(str(x) for x in h))
