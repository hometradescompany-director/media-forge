import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = name => fileURLToPath(new URL(name, import.meta.url));
const command = (bin,args,cwd) => execFileSync(bin,args,{cwd,encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024,stdio:["ignore","pipe","pipe"]}).trim();

export async function native(backend,field,dir,input) {
  const output=resolve(dir,backend+".rgba");
  let detail={};
  switch(backend) {
    case "java":
      command("java",["-Djava.awt.headless=true",source("RenderField.java"),input,output],dir);
      detail={version:command("java",["--version"],dir).split("\n")[0],method:"Java2D"};
      break;
    case "vhdl": {
      // Generate a testbench from the same bounded integer command buffer.
      const rows=field.rects.map((r,i)=>i+" => ("+r.join(",")+")").join(",\n");
      const tb=`library std;
use std.textio.all;
use work.compositor.all;
entity field_tb is end entity;
architecture test of field_tb is
  constant rects : rectangle_list(0 to ${field.rects.length-1}) := (${rows});
begin
  process
    file pixels : text open write_mode is "vhdl.rgb";
    variable row : line;
    variable c : rgb;
  begin
    for y in 0 to ${field.height-1} loop
      for x in 0 to ${field.width-1} loop
        c := pixel(x,y,rects);
        for i in 0 to 2 loop
          write(row,c(i)); write(row,string'(" "));
        end loop;
        writeline(pixels,row);
      end loop;
    end loop;
    wait;
  end process;
end architecture;`;
      await writeFile(resolve(dir,"field_tb.vhd"),tb);
      command("ghdl",["-a","--std=08",source("compositor.vhd"),"field_tb.vhd"],dir);
      command("ghdl",["-e","--std=08","field_tb"],dir);
      command("ghdl",["-r","--std=08","field_tb"],dir);
      const raw=(await readFile(resolve(dir,"vhdl.rgb"),"utf8")).trim().split(/\s+/).map(Number);
      if(raw.length!==field.width*field.height*3 || raw.some(n=>!Number.isInteger(n)||n<0||n>255)) throw Error("invalid VHDL frame");
      const bytes=Buffer.alloc(field.width*field.height*4);
      for(let i=0,j=0;i<raw.length;i+=3,j+=4){bytes[j]=raw[i];bytes[j+1]=raw[i+1];bytes[j+2]=raw[i+2];bytes[j+3]=255;}
      await writeFile(output,bytes);
      detail={version:command("ghdl",["--version"],dir).split("\n")[0],method:"VHDL simulation, not silicon"};
      break;
    }
    case "metal": {
      const air=resolve(dir,"field.air"), library=resolve(dir,"field.metallib");
      command("xcrun",["-sdk","macosx","metal","-c",source("field.metal"),"-o",air],dir);
      command("xcrun",["-sdk","macosx","metallib",air,"-o",library],dir);
      detail={device:command("swift",[source("metal-driver.swift"),input,library,output],dir),method:"Metal compute"};
      break;
    }
    case "tpu":
      detail={device:command("python3",[source("tpu-driver.py"),input,output],dir),method:"JAX TPU tensor compositor"};
      break;
    default: throw Error("unknown native backend");
  }
  return {bytes:await readFile(output),detail};
}
