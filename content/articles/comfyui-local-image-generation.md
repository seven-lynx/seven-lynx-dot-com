---
title: "Local image generation with ComfyUI"
slug: "comfyui-local-image-generation"
summary: "Install ComfyUI locally, run the seven-node Stable Diffusion workflow, find the right model folders, and know when to move to the API."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [comfyui, image-generation, local-ai, tutorial]
reading_time: "15"
table_of_contents: "true"
---

## Overview

ComfyUI is an open source node-based app for image generation, and it also handles video, audio and 3D, which is the software equivalent of a toaster that also does taxes. A node is one box in the graph with inputs and outputs, and a link is the wire connecting an output to an input. The graph is the program. A prompt box hides the whole pipeline behind one text field; ComfyUI lays every step on the table, so I can change one without rewriting the rest.

That visibility is the reason I use it. It is also the reason first runs fail, usually at 1 a.m., while the graph glows like a control panel for a reactor that has already melted. A successful generation needs three things to line up: a graph that matches the version you installed, a model file in a folder ComfyUI reads, and enough VRAM.

VRAM is the memory on your graphics card, and image models treat it like a buffet. This article walks through the local install, the first seven-node Stable Diffusion 1.5 workflow, the model folder, and the update path that keeps versions from drifting.

There are three ways to run it: Comfy Desktop, ComfyUI Portable for Windows, and a manual install. The first run in this article produces a 512 x 512 image from a graph with seven nodes and nine links. That is small enough to understand, and slow enough to be honest about your hardware.

I measured a local install on an NVIDIA GeForce RTX 3060 Ti with 8 GiB of VRAM, and those numbers appear below where they help. No ComfyUI process was running on this machine on 2026-12-22, so console output in this article comes from the official docs and that earlier measurement `[?]`. Where a detail was not verified, I mark it `[?]`.

## Choose an install and check the machine

Comfy Desktop is the easiest route, and I say that as someone who has spent an evening explaining a Python traceback to a wall. The docs say it "runs ComfyUI on your computer" and that "you do not install Python or git or anything from a terminal: the app downloads ComfyUI, sets up its environment, and keeps each copy (a build) in one window." It supports Windows 10 or later, macOS on Apple silicon, and Linux through an AppImage or a .deb package. Desktop tracks the stable release by default.

That build model is worth understanding, because it is the difference between a toolbox and a drawer full of loose knives. Each build is a separate copy of ComfyUI with its own environment, kept in one window, so you can keep a stable build alongside a newer one. You manage updates through the Manage panel described below.

The Portable build is a standalone Windows package with an embedded Python, called `python_embeded`, and you only need to extract it. The docs label it for advanced users who want the latest commits, and recommend Comfy Desktop for new users with NVIDIA or AMD cards. Portable and manual installs follow the latest commits unless you switch channels.

Manual installation works on all system types and GPU types, but you create the virtual environment, clone the repository, and install PyTorch and the requirements yourself. On Windows, the manual install also needs the Microsoft Visual C++ Redistributable, which is a charming way of saying the operating system wants its own paperwork filed before the fun starts.

Check the system requirements before downloading, because finding out your GPU is unsupported after the download is a special kind of heartbreak. Supported systems are Windows and Linux, plus macOS on Apple Silicon. Python 3.12 to 3.14 is recommended, and Python 3.15 works but some dependencies and custom nodes may have issues. Google Chrome version 143 or later is best; earlier versions have known visual glitches and performance problems.

GPU backends are listed by vendor, which is the closest this software comes to a restaurant menu. NVIDIA uses stable PyTorch CUDA 13.0. AMD uses ROCm 7.2 on Linux or ROCm 10.0 on Windows through multi-architecture PyTorch, covering RDNA 2 and 3 and 3.5 and 4 with no separate HIP SDK.

Intel Arc uses `torch.xpu`, and Apple M1 to M4 uses Metal. The docs also list Ascend NPU and Cambricon MLU and Iluvatar Corex, names that sound less like graphics hardware and more like alien dynasties. CPU mode exists through `--cpu` but is slower, and by slower I mean go make dinner.

The Portable NVIDIA downloads are split by card generation, because of course they are. The main NVIDIA package ships an embedded Python 3.13 and PyTorch CUDA 13.0, and it targets modern RTX cards. A second package uses CUDA 12.6 and Python 3.12 for NVIDIA 10-series and older cards.

An ARM64 Windows package with Python 3.14 also exists, along with separate AMD and Intel packages for those systems. The docs say to update your NVIDIA drivers if the portable build does not start.

Windows Desktop has its own limits, and they are the kind that slam the door on your foot. On Windows x64 it supports NVIDIA GPUs and AMD GPUs from RDNA 2 onward. Older AMD cards such as the Radeon RX 580, or ARM64 Windows machines without an NVIDIA GPU, are directed to Comfy Cloud. Intel GPUs go through the manual or Portable route. There is no official Docker image; community images are not maintained or supported by Comfy-Org.

For a first install, choose Desktop unless you specifically need the newest commit or a Portable folder you can move between drives. The rest of this section describes Portable because the folder layout is easy to inspect, and the manual install because it is the path Linux and macOS readers will use.

## Install and start

Pick the Portable archive that matches your GPU, because grabbing the wrong one is how you end up with a folder full of misery and a console window that hates you. The NVIDIA filenames are `ComfyUI_windows_portable_nvidia.7z` for CUDA 13.0 with Python 3.13, and `ComfyUI_windows_portable_nvidia_cu126.7z` for CUDA 12.6 with Python 3.12. The ARM64 package is `ComfyUI_windows_portable_nvidia_arm64.7z`, and the others are `ComfyUI_windows_portable_amd.7z` and `ComfyUI_windows_portable_intel.7z`.

Extract the archive with 7-Zip. The NVIDIA folder contains `ComfyUI`, `python_embeded`, an `update` folder, an `advanced` folder, `README_VERY_IMPORTANT.txt`, and `run_nvidia_gpu.bat`. Double-click `run_nvidia_gpu.bat` to launch. The console should print "To see the GUI go to: http://127.0.0.1:8188", and ComfyUI normally opens the browser for you. Do not close that command window; closing it stops ComfyUI, which is a sentence I have had to say to myself.

CPU fallback lives in the `advanced` folder as `advanced\run_cpu.bat`. The `--cpu` flag in the manual install does the same job, more slowly. Neither is the path to a pleasant afternoon, unless your idea of pleasant is watching a glacier file a report.

The manual install is a short block of commands from the docs:

```text
conda create -n comfyenv
conda activate comfyenv
git clone https://github.com/Comfy-Org/ComfyUI.git
cd ComfyUI
pip install torch torchvision torchaudio --extra-index-url https://download.pytorch.org/whl/cu130
pip install -r requirements.txt
python main.py
```

That sequence creates a conda environment named `comfyenv`, clones ComfyUI, installs the CUDA 13.0 PyTorch wheels, installs the Python requirements, and starts the server. `python main.py --help` prints the built-in help, and the startup flags reference documents the same arguments from `comfy/cli_args.py`.

If you chose Desktop, the app handles the environment and the updates; start it from the installed application and let it open the editor. The Portable and manual routes are for readers who want a folder they can move or a version they control, which is a respectable hobby and a questionable lifestyle.

The default server binds to `127.0.0.1` on port `8188`. A combined example from the startup reference is `python main.py --listen 0.0.0.0 --port 8288 --disable-auto-launch --lowvram`. `--listen` defaults to `127.0.0.1`, `--port` defaults to `8188`, and `--disable-auto-launch` runs the server without opening a browser. Changing `--listen` to `0.0.0.0` exposes the UI to your network, so keep the Manager security setting in mind if you do that.

My measured install started with `run_nvidia_gpu.bat` and reported ComfyUI 0.47.0, frontend 1.60.3, checkout master `c3439e0`, Python 3.13.6 embedded, and PyTorch 2.8.0+cu129. The API answered at `http://127.0.0.1:8188`. Those version numbers are a snapshot from 2026-12-03; the latest release I saw on 2026-12-15 was v0.49.0.

## Verify the version and update

Version checking matters more in ComfyUI than in most tools because a workflow is a graph of named node types. If the node type does not exist in your build, the graph cannot run, and the error does not always explain that the cause is an old install. That is not a bug report; that is a ransom note with a stack trace.

The latest GitHub release on 2026-12-22 was v0.49.0, published 2026-12-15. Its highlights include ACE Music V1 Flash, `Seamless Tiling` nodes for several model families, and Spark attention working on 20-series and 16-series GPUs.

I hit the drift problem directly, and it hit back. The Portable archive that the release page called "latest" unpacked ComfyUI 0.3.50 from 2025-08-13, commit `caef3d88`. That build listed 443 nodes and had no `Flux2Scheduler` or `EmptyFlux2LatentImage` node. Worse, querying an unknown node through `/object_info` returned an empty 200 response rather than an error, so "the API answered" is not proof that a node exists. That is a vending machine that takes your coin, says thank you, and dispenses nothing.

Three commands from the extraction root moved the Portable install to master, which was 0.47.0 at the time:

```powershell
git -C ComfyUI fetch origin master
git -C ComfyUI checkout -B master origin/master
python_embeded\python.exe -m pip install -r ComfyUI\requirements.txt
```

For routine updates, the Portable `update` folder has three scripts. `update_comfyui.bat` moves to the latest development version. `update_comfyui_stable.bat` moves to the latest stable version. `update_comfyui_and_python_dependencies.bat` reinstalls dependencies, which the docs flag as dangerous because it may break custom nodes. Read the name before double-clicking, because the button does not care about your evening, your weekend, or your future.

Desktop updates happen in the Manage panel, where you choose Stable or Latest on GitHub. The docs say Desktop tracks Stable by default. Manual installs update by activating the environment, running `git pull`, installing requirements again with `pip install -r requirements.txt`, and restarting `python main.py`. You can also `git checkout <commit>` to pin a version.

Record the version printed by the console or returned by `/system_stats` with any workflow you share. A graph and a model file do not say which ComfyUI could run them. On my Calotype machine, the probe command was `curl.exe http://127.0.0.1:8188/system_stats`; it reports Python and devices, plus VRAM, and it is worth running before you trust a new workflow. The docs system requirements page may lag releases, so recheck the Python and Chrome minimums on the day you install `[?]`.

Two builds can look identical in the browser and still differ in which nodes they contain. The version string is the cheapest way to notice that before a shared graph fails halfway through loading. Keep the string in the note beside the workflow file, or prepare to explain to your future self why the graph is wearing a hole.

## Put a model in the right folder

ComfyUI lists a checkpoint only when the file is in a `checkpoints` folder that ComfyUI reads. A checkpoint is the model weights file, and the official first-generation tutorial uses `v1-5-pruned-emaonly-fp16.safetensors` from the Hugging Face repository `Comfy-Org/stable-diffusion-v1-5-archive`. Download that file before you build the graph, because a graph with no model is just expensive modern art and a waste of a perfectly good afternoon.

The folder depends on the install. Desktop uses a shared models folder, reached through Menu > Desktop Settings > Storage > Shared Models > Downloads. Portable uses `ComfyUI_windows_portable\ComfyUI\models\checkpoints`. A manual install uses `<ComfyUI>\models\checkpoints`.

If ComfyUI is already open, press `R` to make it re-read the model folders. A missing model notice names the file, for example `v1-5-pruned-emaonly-fp16.safetensors is missing`. The View details button opens the Issues tab with Missing Models and the target folder, which is more useful than guessing at paths and blaming the computer for your own filing system.

To share models across installs, or keep them on another drive, `extra_model_paths.yaml` adds extra search paths, and the startup flag reference includes `--extra-model-paths-config`. The docs describe both, but the exact sample contents of `extra_model_paths.yaml` were not quoted for this article `[?]`. Verify a full sample against the docs or a live install before you copy one, because a broken config file is a small poem about regret.

On an 8 GiB card, my notes say to prefer fp8 or int8 transformer weights and the matching VAE. A bf16 transformer streams from system RAM, which turns a seconds-long run into minutes and teaches you the value of patience against your will. The text encoder in that FLUX.2 setup was 7.49 GiB in bf16 and made the first image slow. Model file sizes and licenses beyond the SD 1.5 archive were not verified for this article `[?]`, so check each model page before downloading anything large.

## Build the seven-node text-to-image workflow

The official first-generation tutorial builds a text-to-image workflow on an empty canvas. It has seven nodes of six types and nine links, and it generates a 512 x 512 image with Stable Diffusion 1.5. Seven nodes is small enough to read, and the graph is the whole lesson, so I will not be hiding the scary parts behind a button labeled Magic.

The nodes come from the canvas Add Node menu under `model` and `image` categories:

- `Load Checkpoint` under `model > loaders` loads the model file and outputs MODEL and CLIP, plus VAE, which is three outputs from one box that is doing its best.

- `CLIP Text Encode (Prompt)` under `model > conditioning` turns a text prompt into conditioning; you add one for the positive prompt and one for the negative prompt.

- `Empty Latent Image` under `model > latent` creates the blank starting image and sets width and height.

- `KSampler` under `model > sampling` uses the model and both prompts to turn the blank latent into the picture.

- `VAE Decode` under `model > latent` converts the KSampler result into a regular image.

- `Save Image` under `image` shows the image and saves it to the output folder.

A latent is the compressed numerical representation the model works in, and conditioning is the numeric guidance produced from your text. VAE stands for variational autoencoder, the part that translates between image pixels and that latent space. The KSampler widgets stay at their defaults for this tutorial: `steps` is `20` and `cfg` is `8.0`. Steps is the number of sampling passes, and CFG is the guidance scale that controls how hard the sampler follows the prompt.

Wire the links in this order. Connect the checkpoint's MODEL output to the KSampler's model input, then connect its CLIP output to both text encoders. Connect the positive encoder's conditioning to the KSampler's positive input, and the negative encoder's conditioning to the negative input. Connect the checkpoint's VAE output to VAE Decode, and Empty Latent Image to the KSampler's `latent_image` input, which is the step everyone forgets after lunch. Finally connect KSampler's latent output to VAE Decode's samples input, and VAE Decode's image output to Save Image's images input.

Click Run or press `Ctrl+Enter`, or `Cmd+Enter` on macOS. The result appears in the `Save Image` node, and the sidebar's Assets > Generated tab also shows it. If a link is missing, the message names the node and input, for example `KSampler is missing a required input: latent_image`. Connect the named input and run again, and try not to take the error message personally; it is only doing its job.

Keep the first run on SD 1.5 to match the official tutorial. Newer models belong in a next-steps paragraph while you are still learning the graph. On the 8 GiB RTX 3060 Ti, a 1024 x 1024, 4-step FLUX.2 klein fp8 image took 43 to 51 seconds per step after the first load, with the first image slower. That is a useful reference for what "enough VRAM" feels like in minutes rather than gigabytes.

Save the workflow as a JSON file once it works. The graph, the widget values, and the link layout travel together in that file, which is why a shared workflow is a better bug report than a screenshot. When you load someone else's workflow, check it against your version and your model folder before you press Run.

## Custom nodes, Manager, troubleshooting, and the API

ComfyUI-Manager is an extension that can install and update and remove and disable custom nodes, which is a lot of verbs for one plugin. It also manages model downloads. It saves and restores snapshots, and detects and installs missing nodes from workflows. Custom nodes are third-party extensions, so they are the main source of breakage; the docs say most submitted issues are related to custom nodes, which is the software equivalent of a house where every room is rented to a different raccoon.

Desktop includes Manager and starts it with `--enable-manager`. Portable and manual installs built into ComfyUI core need it enabled first. Install `ComfyUI\manager_requirements.txt` with the embedded Python, then launch with `--enable-manager`; the stock `run_*.bat` starts without it. Run these Portable commands.

```powershell
.\python_embeded\python.exe -m pip install -r ComfyUI\manager_requirements.txt
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build --enable-manager
```

Manager has security levels named Strict, Standard, Relaxed, Permissive, with Standard recommended. Stricter levels matter most when ComfyUI is exposed with `--listen`. Network modes are Public by default, plus Private and Offline and Personal cloud. Manager flags include `--enable-manager`, `--enable-manager-legacy-ui`, and `--disable-manager-ui`; the last keeps background features without the interface, like a bouncer who still checks IDs from a bunker.

If ComfyUI will not start, check the drivers, because no amount of clicking will fix a driver that has decided to retire on a Friday night. If generation fails, click Show report in the Prompt execution failed dialog and check custom nodes and model files, plus VRAM usage. If it is slow, lower the resolution or batch size, update PyTorch, drop GGUF models, and close other apps. `python main.py --lowvram` is the memory fallback; `--cpu` is the last resort.

Disabling all custom nodes is the first troubleshooting step, because a broken node can fail in ways that look like a model problem. If the graph runs with custom nodes off, re-enable them one at a time. Manager's snapshots are the other safety net after a bad node update, and they are cheaper than rebuilding your whole setup from memory.

The docs add performance notes. On NVIDIA 20-series and newer cards, use cu130 or newer with a 580-series or newer driver. Remove GGUF custom nodes and models, because native formats can be more than 2x faster. Run without any performance flags, because widely shared performance flags usually end up making generation slower than the default settings, which is a beautiful lesson about the internet.

Memory flags include `--reserve-vram 2`, `--disable-smart-memory`, `--cache-none`, `--cache-lru 10`, and `--cache-classic`. On Windows Desktop, if the installer fails, run it as administrator and make sure there are at least 15 GB of disk space.

The server exposes an API for batch work. Routes include `/prompt` to post a workflow prompt and get back a `prompt_id` and `number`, or `error` and `node_errors`. `/history` and `/history/{prompt_id}` return results; `/queue` reads or manages the queue; `/interrupt` stops execution; `/free` unloads models; `/system_stats` reports Python and devices and VRAM; `/object_info` describes node types.

The official batch guide recommends one prompt per job, a manifest, bounded in-flight work, and backoff on 429. A `batch_size` inside one prompt is not a set of independent seeds. Error handling has two traps: `/prompt` can return HTTP 400 with `error` and `node_errors`, or HTTP 200 with `node_errors` when some outputs are ignored. Runtime failures arrive as `execution_error` or `execution_interrupted`, and the final `executing` event with `node: null` happens for both success and failure. Check the history status and error events rather than treating that terminal event as success, because a terminal event that lies is still a liar.

Queue control is limited. `POST /queue` supports clear and delete, and `POST /interrupt` can target a prompt. No pause or resume route is documented, and duplicate prompt IDs are not deduplicated by current core. The official WebSocket examples currently lose failures, and open pull requests exist to fix them, so polling the history route for a prompt ID is a safe first automation path. The full queueing behavior belongs in a separate automation guide; this article stops at the routes and the known traps.

The console line and stats in this article come from the docs and the Calotype measurement log, not a live run on 2026-12-22 `[?]`. Start ComfyUI and run `curl.exe http://127.0.0.1:8188/system_stats` on your own machine to see the same fields before you trust a shared transcript.

## Further reading

- [Your First Image in ComfyUI](https://docs.comfy.org/get_started/first_generation.md) - the exact seven-node first workflow, with the node table and troubleshooting entries this article follows.

- [ComfyUI System Requirements](https://docs.comfy.org/installation/system_requirements.md) - current Python and Chrome requirements plus GPU backends to check before recommending hardware.

- [ComfyUI Portable for Windows](https://docs.comfy.org/installation/comfyui_portable_windows.md) - the portable package choices, folder layout, and startup line.

- [ComfyUI-Manager Overview](https://docs.comfy.org/manager/overview.md) - what Manager does and why custom nodes break installs.

- [ComfyUI Server Routes](https://docs.comfy.org/development/comfyui-server/comms_routes.md) - the server routes behind the API section and any batch automation.

- [ComfyUI releases](https://github.com/Comfy-Org/ComfyUI/releases) - release notes and the current version anchor for this article.
