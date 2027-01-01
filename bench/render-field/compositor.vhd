library ieee;
use ieee.std_logic_1164.all;
package compositor is
  type rectangle is record
    x, y, w, h, r, g, b : integer;
  end record;
  type rectangle_list is array(natural range <>) of rectangle;
  type rgb is array(0 to 2) of integer range 0 to 255;
  function pixel(px, py : integer; rects : rectangle_list) return rgb;
end package;
package body compositor is
  function pixel(px, py : integer; rects : rectangle_list) return rgb is
    variable color : rgb := (0,0,0);
  begin
    for i in rects'range loop
      if px >= rects(i).x and px < rects(i).x + rects(i).w and
         py >= rects(i).y and py < rects(i).y + rects(i).h then
        color := (rects(i).r, rects(i).g, rects(i).b);
      end if;
    end loop;
    return color;
  end function;
end package body;
