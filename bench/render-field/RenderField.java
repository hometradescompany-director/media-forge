import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.*;
import java.nio.file.*;
import java.util.Scanner;

class RenderField {
  public static void main(String[] args) throws IOException {
    try (Scanner in = new Scanner(Path.of(args[0]))) {
      int width = in.nextInt(), height = in.nextInt(), count = in.nextInt();
      if (width < 1 || width > 512 || height < 1 || height > 512 || count < 1 || count > 512)
        throw new IllegalArgumentException("bounds");
      BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
      Graphics2D g = image.createGraphics();
      try {
        for (int i=0; i<count; i++) {
          int x=in.nextInt(), y=in.nextInt(), w=in.nextInt(), h=in.nextInt();
          g.setColor(new Color(in.nextInt(), in.nextInt(), in.nextInt()));
          g.fillRect(x,y,w,h);
        }
      } finally { g.dispose(); }
      try (OutputStream out = new BufferedOutputStream(Files.newOutputStream(Path.of(args[1])))) {
        for (int y=0; y<height; y++) for (int x=0; x<width; x++) {
          int argb=image.getRGB(x,y);
          out.write(argb>>>16); out.write(argb>>>8); out.write(argb); out.write(argb>>>24);
        }
      }
    }
  }
}
