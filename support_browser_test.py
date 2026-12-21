"""Real Chromium + actual MediaStream frames; controlled canvas and transcript fixtures."""
from pathlib import Path
import subprocess, sys, time, socket, os, json
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parent
srv=subprocess.Popen([sys.executable,str(root/'server.py')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for i in range(40):
        try:
            with socket.create_connection(('127.0.0.1',8000),.2): break
        except OSError: time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':1440,'height':1100})
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.add_init_script("""(() => {
          let cfg;
          Object.defineProperty(navigator.mediaDevices,'setCaptureHandleConfig',{value:c=>{cfg=c}});
          Object.defineProperty(navigator.mediaDevices,'getDisplayMedia',{value:async(options)=>{
            if(options.preferCurrentTab!==true || options.selfBrowserSurface!=='include') throw Error('Current tab must be offered');
            const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
            canvas.width=innerWidth; canvas.height=innerHeight;
            function paint(){
              ctx.fillStyle='#0c101a';ctx.fillRect(0,0,canvas.width,canvas.height);
              for(const el of document.querySelectorAll('#targets button')){
                const r=el.getBoundingClientRect(); if(!r.width||!r.height)continue;
                ctx.fillStyle=getComputedStyle(el).backgroundColor;
                ctx.fillRect(r.x,r.y,r.width,r.height);
              }
            }
            paint();setInterval(paint,33);
            const stream=canvas.captureStream(30),track=stream.getVideoTracks()[0];
            const actual=track.getSettings.bind(track);
            track.getSettings=()=>({...actual(),displaySurface:'browser'});
            track.getCaptureHandle=()=>({handle:cfg.handle});
            return stream;
          }});
          class VoiceFixture {
            start(){window.fixtureSpeech=this;}
            abort(){this.onend?.();}
          }
          window.SpeechRecognition=VoiceFixture;
        })()""")

        page.goto('http://127.0.0.1:8000/support.html')
        page.locator('#share').click()
        expect(page.locator('#result')).to_have_text('Tab capture on')
        def command(value):
            page.locator('#intent').fill(value)
            page.locator('#intent').press('Enter')
        command('show open tickets')
        expect(page.locator('#ticket-state')).to_have_text('Open · all categories · 2 ticket(s)')
        command('search vpn')
        expect(page.locator('#ticket-state')).to_have_text('Open · vpn · 1 ticket(s)')
        command('open ticket 101')
        expect(page.locator('#ticket-detail')).to_contain_text('VPN')
        # Filtered-out tickets must not execute.
        command('open ticket 103')
        expect(page.locator('#metrics')).to_contain_text('no action')
        expect(page.locator('#ticket-detail')).to_contain_text('VPN')
        command('clear search')
        expect(page.locator('#ticket-state')).to_have_text('Open · all categories · 2 ticket(s)')
        page.locator('#mic').click()
        page.evaluate('''() => {
         const rec=fixtureSpeech;
         rec.onspeechstart();
         rec.onspeechend();
         rec.onresult({resultIndex:0,results:[Object.assign([{transcript:'show resolved tickets'}],{isFinal:true})]});
        }''')
        expect(page.locator('#ticket-state')).to_have_text('Resolved · all categories · 1 ticket(s)')
        page.locator('#halt').click()
        page.locator('#share').click()
        expect(page.locator('#result')).to_have_text('Tab capture on')
        page.select_option('#pairs','10')
        page.locator('#bench').click()
        expect(page.locator('#suiteStatus')).to_contain_text('Done. 20 attempts.',timeout=26000)
        report=json.loads(page.locator('#metrics').inner_text())
        for c in report['cohorts']:
            assert c['correct']==10,report
        assert not errors,errors
        print(json.dumps({'test':'support workflow; synthetic canvas stream and injected speech, not physical microphone','report':report},indent=2))
finally:
    srv.terminate()
    srv.wait(timeout=5)
