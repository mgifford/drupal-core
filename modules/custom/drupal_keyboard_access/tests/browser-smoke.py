"""Optional standalone browser test of JS behavior, using a minimal Drupal stub.

This is not a Drupal installation or a test of Twig/render/cache integration.
Run with Python Playwright and Chromium installed. Set CHROMIUM_PATH as needed.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
fixture = '''<!doctype html><html lang="en"><title>Keyboard test fixture</title>
<section data-dka class="dka"><div class="dka-controls">
<button data-dka-open="palette" hidden>Command palette</button>
<button data-dka-open="help" hidden>Keyboard help</button><a href="#prefs">Preferences</a>
</div><dialog data-dka-dialog hidden aria-labelledby="dka-title"><h2 id="dka-title">Commands</h2>
<label for="search">Find a command</label><input id="search" data-dka-search type="search"><p role="status" data-dka-status></p>
<ul data-dka-list>
<li data-dka-command="navigation.command_palette" data-dka-binding="Alt+Shift+K" data-dka-action="palette"><button data-dka-execute>Open command palette</button></li>
<li data-dka-command="help.shortcuts" data-dka-binding="Alt+Shift+H" data-dka-action="help"><button data-dka-execute>Show keyboard shortcuts</button></li>
<li data-dka-command="navigation.main_content" data-dka-binding="Alt+Shift+M" data-dka-action="main"><button data-dka-execute>Jump to main content</button></li>
<li data-dka-command="form.first_error" data-dka-binding="Alt+Shift+E" data-dka-action="first_error"><button data-dka-execute>Find first validation error</button></li>
<li data-dka-command="navigation.content" data-dka-binding=""><a data-dka-execute href="#prefs">Preferences</a></li>
</ul><button data-dka-close>Close</button></dialog></section>
<main><h1>Editing article</h1><form><label for="title">Title</label><input id="title" aria-invalid="true"><div contenteditable="true" id="editor" role="textbox" aria-label="Editor"></div></form></main></html>'''
stub = '''window.Drupal = {behaviors:{},t:s=>s,formatPlural:(n,a,b)=>n===1?a:b.replace('@count',n)};
window.once = (id, selector, context) => [...context.querySelectorAll(selector)].filter(el=>{if(el.dataset.once)return false;el.dataset.once=id;return true;});
once.remove = (id,selector,context)=>[...context.querySelectorAll(selector)];'''
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 320, 'height': 720})
    page.set_default_timeout(4000)
    page.set_content(fixture)
    page.add_style_tag(path=str(root/'css/keyboard-access.css'))
    page.add_script_tag(content=stub)
    page.add_script_tag(path=str(root/'js/keyboard-access.js'))
    page.evaluate('Drupal.behaviors.drupalKeyboardAccess.attach(document)')
    palette = page.locator('[data-dka-open="palette"]')
    dialog = page.locator('dialog')
    palette.focus()
    page.keyboard.press('Alt+Shift+K')
    assert dialog.evaluate('(e) => e.open')
    assert page.locator('#search').evaluate('(e) => document.activeElement === e')
    page.locator('#search').fill('validation')
    assert page.locator('[data-dka-command]:visible').count() == 1
    page.keyboard.press('Escape')
    page.wait_for_function("!document.querySelector('dialog').open")
    page.wait_for_function("document.activeElement.matches('[data-dka-open=palette]')")
    assert not dialog.evaluate('(e) => e.open')
    assert palette.evaluate('(e) => document.activeElement === e')
    page.locator('#title').focus()
    page.keyboard.press('Alt+Shift+K')
    assert not dialog.evaluate('(e) => e.open')
    page.keyboard.type('hello')
    assert page.locator('#title').input_value() == 'hello'
    palette.focus()
    page.keyboard.press('Alt+Shift+E')
    assert page.locator('#title').evaluate('(e) => document.activeElement === e')
    palette.click()
    page.locator('[data-dka-command="navigation.main_content"] button').click()
    assert page.locator('main').evaluate('(e) => document.activeElement === e')
    palette.focus()
    page.keyboard.press('Alt+Shift+M')
    assert page.locator('main').evaluate('(e) => document.activeElement === e')
    page.evaluate("document.querySelectorAll('[data-dka-command]').forEach(e=>e.dataset.dkaBinding='')")
    palette.focus()
    page.keyboard.press('Alt+Shift+K')
    assert not dialog.evaluate('(e) => e.open')
    palette.click()
    assert dialog.evaluate('(e) => e.open')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.emulate_media(forced_colors='active')
    assert dialog.is_visible()
    browser.close()
print('Standalone Chromium behavior smoke checks passed (not Drupal integration).')
