# Alfredinary

Alfred 👉 Take Screenshot 👉 Cloudinary 👉 Clipboard

Zero-dependency Alfred workflow powered by native Node.js (`>= 22.0.0`).

## Features

This workflow provides this in a single command:

1. Take screenshot on your Mac
2. Upload it to [Cloudinary](https://cloudinary.com)
3. Get back the HTTPS image link in your clipboard
4. Paste and use! <kbd>cmd ⌘</kbd>+<kbd>V</kbd>

## Why?

- Quickly share screenshots
- No need to store the files on your computer if you don't want
- HTTPS image links
- Zero external npm dependencies (uses built-in `fetch`, `FormData`, `node:crypto`, and `process.loadEnvFile`)
- All the benefits from Cloudinary: image management, transformations via URL parameters, cloud storage, fast delivery via CDN

## Install

Requires Node.js `>= 22.0.0` (no `npm install` needed).

1. Clone this repository or symlink it into your Alfred Workflows folder.

2. Create an `.env` file in the workflow root (you can copy `.env-example` to `.env`) and edit `PATHNAME` and `FILENAME` as you wish:

```bash
CLOUDNAME="XXXXX"
APIKEY="XXXXXXXXXXXX"
APISECRET="XXXXXXXXXXXX"
PATHNAME="/Users/myusername/Pictures/screenshots/"
FILENAME="screenshot.jpg"
FOLDERNAME="/alfred"
```

Get `CLOUDNAME`, `APIKEY`, and `APISECRET` from your account on [Cloudinary](https://cloudinary.com).

3. Edit the temporary screenshot path in the workflow's first bash script if needed. The default is `/users/${username}/dropbox/screenshots/screenshot.jpg`.

## Use

1. Open Alfred and type `alfredinary` + <kbd>Enter</kbd>.
2. Take a screenshot as usual: select a region or press <kbd>Space</kbd> to capture a window.
3. Alfredinary uploads the screenshot to Cloudinary and copies the HTTPS URL to your clipboard.
4. <kbd>cmd ⌘</kbd>+<kbd>V</kbd>

## Test

```bash
npm test
```
