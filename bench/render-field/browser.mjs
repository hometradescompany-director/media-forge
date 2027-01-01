export async function createBrowser(field) {
  // The environment override is a local module path for already-installed Playwright.
  const { chromium } = await import(process.env.RENDER_FIELD_PLAYWRIGHT ?? "@playwright/test");
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.RENDER_FIELD_CHROMIUM ? { executablePath: process.env.RENDER_FIELD_CHROMIUM } : {}),
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: field.width, height: field.height }, deviceScaleFactor: 1 });
  await page.route("**/*", route => route.abort());
  const version = browser.version();
  async function render(backend) {
    await page.setContent('<!doctype html><style>html,body{margin:0;overflow:hidden}#field{position:relative;overflow:hidden}#field>div{position:absolute}</style><main id="field"></main>');
    const result = await page.evaluate(({field,backend}) => {
      const {width,height,rects} = field;
      const root = document.getElementById("field");
      root.style.width = width+"px"; root.style.height = height+"px";
      if (backend === "css") {
        for (const [x,y,w,h,r,g,b] of rects) {
          const tile=document.createElement("div");
          Object.assign(tile.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px",backgroundColor:`rgb(${r},${g},${b})`});
          root.append(tile);
        }
        return { count: root.children.length };
      }
      const canvas=document.createElement("canvas"); canvas.width=width; canvas.height=height; root.append(canvas);
      if (backend==="canvas") {
        const ctx=canvas.getContext("2d",{willReadFrequently:true});
        if(!ctx) return null;
        for(const [x,y,w,h,r,g,b] of rects){ctx.fillStyle=`rgb(${r},${g},${b})`;ctx.fillRect(x,y,w,h);}
        return { bytes:Array.from(ctx.getImageData(0,0,width,height).data) };
      }
      const gl=canvas.getContext("webgl",{alpha:true,antialias:false,preserveDrawingBuffer:true});
      if(!gl) return null;
      gl.disable(gl.DITHER); gl.enable(gl.SCISSOR_TEST);
      for(const [x,y,w,h,r,g,b] of rects){
        gl.scissor(x,height-y-h,w,h);
        gl.clearColor(r/255,g/255,b/255,1); gl.clear(gl.COLOR_BUFFER_BIT);
      }
      const bottomUp=new Uint8Array(width*height*4), topDown=new Uint8Array(bottomUp.length);
      gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bottomUp);
      if(gl.getError()!==gl.NO_ERROR) throw Error("WebGL error");
      for(let y=0;y<height;y++) topDown.set(bottomUp.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);
      const ext=gl.getExtension("WEBGL_debug_renderer_info");
      return {bytes:Array.from(topDown),renderer: ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
    }, {field,backend});
    if (!result) throw new Error(backend+" context unavailable");
    if (backend==="css") {
      if (result.count!==field.rects.length) throw new Error("DOM tile count mismatch");
      const screenshot = await page.screenshot({type:"png",animations:"disabled"});
      // Decode actual compositor output in the browser; no CSS style inference.
      const bytes = await page.evaluate(async base64 => {
        const img=new Image(); img.src="data:image/png;base64,"+base64; await img.decode();
        const c=document.createElement("canvas"); c.width=img.width; c.height=img.height;
        const ctx=c.getContext("2d"); ctx.drawImage(img,0,0);
        return Array.from(ctx.getImageData(0,0,c.width,c.height).data);
      }, screenshot.toString("base64"));
      return { bytes:Buffer.from(bytes), detail:{version,method:"DOM compositor screenshot"}, screenshot };
    }
    return {bytes:Buffer.from(result.bytes),detail:{version,renderer:result.renderer??null}};
  }
  return {render,close:()=>browser.close()};
}
