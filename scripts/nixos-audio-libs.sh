# 在 NixOS 上 source 本文件，为 Python 音频轮子提供动态库；其他 Linux 通常不需要。
_interview_cpp=''
for _interview_file in /nix/store/*-gcc-*-lib/lib/libstdc++.so.6; do
  if [ -f "$_interview_file" ]; then _interview_cpp=${_interview_file%/*}; break; fi
done
_interview_zlib=''
for _interview_file in /nix/store/*-zlib-*/lib/libz.so.1; do
  if [ -f "$_interview_file" ]; then _interview_zlib=${_interview_file%/*}; break; fi
done
if [ -z "$_interview_cpp" ] || [ -z "$_interview_zlib" ]; then
  printf '%s\n' '未找到 NixOS libstdc++ 或 zlib；请先安装对应运行库。' >&2
  return 1 2>/dev/null || exit 1
fi
export LD_LIBRARY_PATH="$_interview_cpp:$_interview_zlib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
unset _interview_cpp _interview_zlib _interview_file
