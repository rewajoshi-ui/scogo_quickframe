from pathlib import Path
import subprocess,sys,time,socket,os
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parent
srv=subprocess.Popen([sys.executable,str(root/'server.py')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for i in range(30):
        try:
            with socket.create_connection(('127.0.0.1',8000),.2): break
        except OSError: time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':390,'height':844})
        errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto('http://127.0.0.1:8000')
        page.locator('#intent').fill('open mint')
        page.locator('#form button').click()
        expect(page.locator('#result')).to_have_text('Opened Mint')
        page.select_option('#mode','sequential')
        page.locator('#intent').fill('open coral')
        page.locator('#intent').press('Enter')
        expect(page.locator('#result')).to_have_text('Opened Coral')
        page.evaluate("""() => {
          document.querySelector('#intent').value='open amber';
          document.querySelector('#form').requestSubmit();
          document.querySelector('#shuffle').click();
        }""")
        expect(page.locator('#metrics')).to_contain_text('layout changed')
        expect(page.locator('#result')).to_have_text('Opened Coral')
        page.evaluate("""() => {
          const el=document.querySelector('#intent'), f=document.querySelector('#form');
          el.value='open amber';f.requestSubmit();el.value='open mint';f.requestSubmit();
        }""")
        expect(page.locator('#metrics')).to_contain_text('intent changed')
        expect(page.locator('#result')).to_have_text('Opened Mint')
        page.evaluate("""() => {
          document.querySelector('#intent').value='open amber';
          document.querySelector('#form').requestSubmit();document.querySelector('#halt').click();
        }""")
        expect(page.locator('#metrics')).to_contain_text('intent changed')
        expect(page.locator('#result')).to_have_text('Stopped')
        with page.expect_download() as dl: page.locator('#download').click()
        assert dl.value.suggested_filename=='quickframe-results.json'
        assert page.evaluate('document.documentElement.scrollWidth===window.innerWidth')
        assert not errors, errors
        print('PASS: both modes, target movement, replacement intent, stop, download, and mobile layout')
finally:
    srv.terminate()
    srv.wait(timeout=5)
