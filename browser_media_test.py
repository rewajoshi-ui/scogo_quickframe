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
        page=browser.new_page(viewport={'width':1000,'height':950})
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
                const r=el.getBoundingClientRect();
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
        page.goto('http://127.0.0.1:8000/')
        page.select_option('#planner','vision')
        page.locator('#share').click()
        expect(page.locator('#result')).to_have_text('Tab capture on')
        page.locator('#intent').fill('open mint')
        page.locator('#intent').press('Enter')
        expect(page.locator('#result')).to_have_text('Opened Mint')
        page.locator('#shuffle').click()
        page.locator('#mic').click()
        page.evaluate("""() => {
         const rec=fixtureSpeech;
         rec.onspeechstart();
         rec.onspeechend();
         rec.onresult({resultIndex:0,results:[Object.assign([{transcript:'pick salmon'}],{isFinal:true})]});
        }""")
        expect(page.locator('#result')).to_have_text('Opened Coral')
        page.get_by_text('Voice timing results',exact=True).evaluate('(el)=>el.parentElement.open=true')
        def speak(target, boundary=True):
            page.evaluate('''([target,boundary])=>{
              const rec=fixtureSpeech;
              rec.onspeechstart();
              if(boundary) rec.onspeechend();
              rec.onresult({resultIndex:0,results:[Object.assign([{transcript:'open '+target}],{isFinal:true})]});
            }''',[target,boundary])
        page.locator('#voiceArm').evaluate('(el)=>el.click()')
        speak('amber')
        expect(page.locator('#voiceStatus')).to_contain_text('Correct.')
        seq, con=json.loads(page.locator('#voiceReport').inner_text())
        assert (seq['attempts'],seq['correct'],seq['speechEndToPaintMs']['n'])==(1,1,1)
        assert con['attempts']==0
        page.locator('#voiceArm').evaluate('(el)=>el.click()')
        speak('amber',False)
        expect(page.locator('#voiceStatus')).to_contain_text('Speech-end timing unavailable')
        seq, con=json.loads(page.locator('#voiceReport').inner_text())
        assert (con['attempts'],con['correct'],con['speechBoundaryMissing'])==(1,1,1)
        assert con['speechEndToPaintMs']['n']==0
        page.locator('#voiceArm').evaluate('(el)=>el.click()')
        speak('coral')
        expect(page.locator('#voiceStatus')).to_contain_text('wrong target')
        assert page.locator('#result').inner_text()=='Opened Amber'
        # Force preparation to await a fresh layout, then interrupt the plan
        # with a new speech onset and an interim result. Neither may click.
        page.evaluate("""() => {
          document.getElementById('shuffle').click();
          const rec=fixtureSpeech;
          rec.onspeechstart();
          rec.onspeechend();
          rec.onresult({resultIndex:0,results:[Object.assign([{transcript:'open mint'}],{isFinal:true})]});
          rec.onspeechstart();
          rec.onresult({resultIndex:0,results:[Object.assign([{transcript:'open coral'}],{isFinal:false})]});
        }""")
        expect(page.locator('#metrics')).to_contain_text('intent changed')
        assert page.locator('#result').inner_text()=='Opened Amber'
        page.locator('#halt').click()
        expect(page.locator('#result')).to_have_text('Stopped')
        page.locator('#share').click()
        expect(page.locator('#result')).to_have_text('Tab capture on')
        page.select_option('#pairs','30')
        page.locator('#bench').click()
        expect(page.locator('#suiteStatus')).to_contain_text('Done. 60 attempts.',timeout=26000)
        report=json.loads(page.locator('#metrics').inner_text())
        for c in report['cohorts']:
            assert c['correct']==30,report
        assert not errors,errors
        print(json.dumps({'test':'real Chromium, live synthetic MediaStream + injected recognized speech (not live microphone or tab consent)','voice_checks':['timed action','missing boundary','wrong target rejected','interrupted intent rejected'],'report':report},indent=2))
finally:
    srv.terminate()
    srv.wait(timeout=5)
