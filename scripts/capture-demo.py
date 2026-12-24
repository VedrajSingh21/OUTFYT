"""Reproduce README screenshots/GIF from a clean built OUTFYT using synthetic fixtures.
Requires Python playwright, Pillow, and Chromium (CHROMIUM_PATH optionally selects a system binary).
No external requests, real users, camera permission or real photos are used.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import io, json, os, signal, subprocess, socket, time, urllib.request
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs'/'images'
OUT.mkdir(parents=True,exist_ok=True)

def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0));return sock.getsockname()[1]

def capture():
    assert (ROOT/'dist/index.html').is_file(), 'Run npm run build first'
    frames=[]; blocked=[]; errors=[]
    with TemporaryDirectory(prefix='outfyt-capture-') as temp:
        port=free_port();base=f'http://127.0.0.1:{port}'
        state=Path(temp)/'state.json'
        env={**os.environ,'PORT':str(port),'OUTFYT_DATA_FILE':str(state),'OUTFYT_ENABLE_GEMINI':'false','OUTFYT_ENABLE_WEATHER':'false'}
        server=subprocess.Popen(['npm','start'],cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,start_new_session=True)
        try:
            for _ in range(80):
                try:
                    with urllib.request.urlopen(base+'/api/health',timeout=1) as response:
                        assert json.load(response)['frontend']; break
                except Exception:
                    if server.poll() is not None: raise RuntimeError('Production command stopped')
                    time.sleep(.1)
            else: raise RuntimeError('Production server did not become ready')
            with sync_playwright() as p:
                browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}),headless=True,args=['--no-sandbox'])
                context=browser.new_context(viewport={'width':1280,'height':1000},device_scale_factor=1,reduced_motion='reduce')
                def network(route):
                    if route.request.url.startswith(base+'/'): route.continue_()
                    else: blocked.append(route.request.url);route.abort()
                context.route('**/*',network)
                page=context.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
                def snapshot(name):
                    while page.locator('[data-sonner-toast]').count():
                        page.locator('[data-sonner-toast]').first.wait_for(state='detached',timeout=12000)
                    page.wait_for_timeout(300)
                    data=page.screenshot(type='jpeg',quality=83,animations='disabled')
                    (OUT/f'{name}.jpg').write_bytes(data)
                    frames.append(Image.open(io.BytesIO(data)).convert('RGB').resize((840,656),Image.Resampling.LANCZOS))
                page.goto(base);page.get_by_text('Your wardrobe, reimagined.').wait_for();snapshot('landing')
                page.get_by_role('button',name='Start Styling Now').click();page.get_by_placeholder('e.g. Jaipur, Delhi, Mumbai, London').fill('Jaipur');page.get_by_role('button',name='Continue').click()
                page.get_by_role('button',name='Work / Office').click();page.get_by_role('button',name='Continue').click()
                page.get_by_text('Confident',exact=True).click();page.get_by_role('button',name='Continue').click()
                page.get_by_role('button',name='Smart Casual').click();page.get_by_role('button',name='Continue').click()
                page.get_by_role('button',name='navy',exact=True).click();page.get_by_role('button',name='white',exact=True).click();page.get_by_role('button',name='Continue').click()
                page.get_by_placeholder('e.g. Navy blazer, white button-up shirt, blue jeans, white leather sneakers').fill('Navy blazer, White button-up shirt, Black jeans, Beige trousers, White sneakers, Brown leather boots, Black hoodie')
                page.get_by_role('button',name='Complete Styling Setup').click();page.wait_for_url('**/app/stylist');page.get_by_text('Your stylist',exact=True).wait_for()
                page.get_by_role('button',name='Wardrobe',exact=True).click();page.get_by_text('7 local entries').wait_for();page.get_by_role('button',name='Add Items').click()
                # A synthetic garment drawing created solely for this test; no photo of a person.
                file=Path(temp)/'synthetic-shirt.png';image=Image.new('RGB',(300,260),'#f5f0ff');d=ImageDraw.Draw(image);d.polygon([(70,60),(120,32),(150,48),(180,32),(230,60),(270,120),(218,150),(202,115),(202,228),(98,228),(98,115),(82,150),(30,120)],fill='#6d7eb5',outline='#45578d',width=5);image.save(file)
                page.locator('input[type=file]').set_input_files(file);page.get_by_label('Item 1 name').fill('Blue cotton tee');page.get_by_label('Item 1 category').select_option('tops');page.get_by_label('Item 1 color').fill('blue');page.get_by_role('button',name='Confirm & Add').click();page.get_by_text('8 local entries').wait_for();assert page.get_by_alt_text('Blue cotton tee').is_visible();snapshot('wardrobe')
                page.get_by_role('button',name='Dashboard',exact=True).click();page.get_by_text('8 local garment entries').wait_for();snapshot('dashboard')
                page.get_by_role('button',name='Outfit Studio',exact=True).first.click();page.get_by_role('button',name='Generate Outfits').click();page.get_by_text('Curated smart-casual 1',exact=True).wait_for();snapshot('outfit-studio');page.get_by_role('button',name='Compare first two looks').click();page.get_by_text('Hide comparison').wait_for();page.get_by_role('button',name='Hide comparison').click();page.get_by_role('button',name='Save Curated smart-casual 1').click();page.get_by_text('Look saved',exact=True).wait_for();page.get_by_role('button',name='Save Curated smart-casual 2').click();page.get_by_role('button',name='Save Curated smart-casual 3').click()
                page.get_by_role('button',name='Saved Looks',exact=True).click();page.get_by_text('Curated smart-casual 1').wait_for();page.once('dialog',lambda dialog:dialog.accept('Work outfits'));page.get_by_role('button',name='New Collection').click();page.get_by_role('button',name='Work outfits').wait_for();page.get_by_label('Collection for Curated smart-casual 1').select_option(label='Work outfits');page.get_by_label('Collection for Curated smart-casual 2').select_option(label='Work outfits');page.get_by_label('Collection for Curated smart-casual 3').select_option(label='Work outfits');page.get_by_role('button',name='Work outfits').click();page.get_by_text('Curated smart-casual 1').wait_for();snapshot('saved-looks')
                page.get_by_role('button',name='AI Stylist',exact=True).click();page.get_by_label('Message stylist').fill('Generate an outfit for office');page.get_by_role('button',name='Send message').click();page.get_by_text('Here are local, rule-based combinations from your wardrobe.').wait_for();snapshot('stylist');page.get_by_role('button',name='History',exact=True).click();page.wait_for_url('**/app/history');page.get_by_role('heading',name='Style History').wait_for();page.get_by_role('paragraph').filter(has_text='Generate an outfit for office').wait_for();snapshot('history')
                page.get_by_role('button',name='Live Mirror',exact=True).click();page.get_by_text('Private local preview').wait_for();assert page.get_by_role('button',name='Enable local camera').is_visible();# intentionally no camera authorization or capture
                page.get_by_role('button',name='Close mirror').click();page.get_by_role('button',name='Settings',exact=True).click();page.get_by_text('Delete all local data').wait_for();page.reload();page.get_by_role('button',name='Wardrobe',exact=True).click();page.get_by_text('8 local entries').wait_for()
                assert not errors,errors;assert not blocked,blocked
                # Mobile route smoke: no horizontal page overflow and navigable sidebar.
                mobile=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1,reduced_motion='reduce');mobile.route('**/*',network);mp=mobile.new_page();mp.goto(base+'/app/wardrobe');mp.get_by_text('8 local entries').wait_for();assert mp.evaluate('document.documentElement.scrollWidth <= innerWidth');mp.get_by_role('button',name='Open navigation').click();mp.get_by_role('button',name='Outfit Studio',exact=True).click();mp.get_by_role('heading',name='Outfit Studio',exact=True).wait_for();mobile.close();browser.close()
            assert not blocked,blocked
        finally:
            if server.poll() is None: os.killpg(server.pid,signal.SIGTERM);server.wait(timeout=10)
        assert not Path(str(state)+'.lock').exists(),'Production server did not remove its lock at shutdown'
    # Actual interface frames only, no fabricated animation or audio.
    frames[0].save(OUT/'walkthrough.gif',save_all=True,append_images=frames[1:],duration=1500,loop=0,optimize=True,disposal=2)
    print(f'Captured {len(frames)} real app screen images and {len(frames)}-frame silent GIF; zero external browser requests or JS errors.')

if __name__=='__main__':capture()
