#!/bin/bash
# clk.sh x y [button]
export DISPLAY=:5; xdotool mousemove $1 $2; sleep .3; xdotool mousedown ${3:-1}; sleep .2; xdotool mouseup ${3:-1}
