---
title: "Build ollama from source on Windows"
author: "tanwubin"
date: "2025-02-06T21:44:37+08:00"
url: "https://blog.sparkbigbang.com/en/build-ollama-from-source/"
markdown: "https://blog.sparkbigbang.com/en/build-ollama-from-source/index.md"
description: "How to Build Ollama from Source for running Large Language Models on Windows"
lang: "en"
tags: ["Ollama"]
series: ["AI_Tools"]
reading_minutes: 1
source: BlogSparkBigBang — AI-Era Blog
---

##### Install prerequisites

Install prerequisites:

- [Go](https://go.dev/doc/install)
- C/C++ Compiler e.g. Clang on macOS, [TDM-GCC](https://jmeubank.github.io/tdm-gcc/download/) (Windows amd64) or [llvm-mingw](https://github.com/mstorsjo/llvm-mingw) (Windows arm64), GCC/Clang on Linux.

Then build and run Ollama from the root directory of the repository:

```shell
go run . serve
```

##### configure and build the project and run Ollama

Install prerequisites:

- [CMake](https://cmake.org/download/)
- [Visual Studio 2022](https://visualstudio.microsoft.com/downloads/) including the Native Desktop Workload
- (Optional) NVIDIA GPU support
  - [CUDA SDK](https://developer.nvidia.com/cuda-downloads?target_os=Windows&target_arch=x86_64&target_version=11&target_type=exe_network)

> [Notice]
> Ensure prerequisites are in `PATH` before running CMake.

> [Notice]
> CUDA is only compatible with Visual Studio CMake generators.

Then, configure and build the project:

```shell
cmake -B build
cmake --build build --config Release
```

Lastly, run Ollama:

```shell
go run . serve
```

##### Build Ollama.exe

Install source code:

```shell
git clone https://github.com/tanwubin/ollama.git
cd ollama
```

compile the source to ollama.exe

```shell
go generate ./...
go build .
```

##### Pull Models

Install Models:

```shell
cd ollama
ollama.exe pull llama3.2
ollama.exe pull deepseek-r1:7b
```

##### Use curl to test

```shell
curl http://127.0.0.1:11434/api/generate -d '{
  "model": "llama3.2",
  "prompt": "Why is the sky blue?",
  "stream": false
}'
```

if you see the response of llama3.2 model, it means works!


<!--
  来源: Build ollama from source on Windows — https://blog.sparkbigbang.com/en/build-ollama-from-source/
  引用请保留原文链接。需要整站语料: https://blog.sparkbigbang.com/llms.txt
-->
