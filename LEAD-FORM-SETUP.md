# Lead capture setup

## Run the website

Install Node.js 18 or newer, extract the website ZIP, and run this command from the extracted folder.

```sh
node server.cjs
```

Open `http://127.0.0.1:4173/`. The API saves confirmed requests to `data/leads.jsonl` in the working directory. Each line is one JSON lead. The file is created on the first successful submission.

Opening the HTML file directly cannot save leads. Use the server URL for the working form.

## Embed the component

Include `lead-capture.css` and defer-load `lead-capture.js` on the page, then place this element where the form should appear.

```html
<div data-lead-form data-endpoint="/api/leads"></div>
```

Forms present at page load mount automatically. For a dynamically added element, call `window.LeadCapture.mount(element)`. Set `data-source-page` to override the default page path.

## Hosting

Run the Node server on a host with persistent storage. Set `PORT`, `HOST` and `LEADS_FILE` as needed. For example, set `LEADS_FILE` to a file on a persistent volume. Keep the endpoint on the same origin as the website. Static-only hosting needs its own `POST /api/leads` handler that validates and persists the six fields before returning `{"saved":true}`.

The form opens WhatsApp only after the server confirms the save. If opening a new tab is blocked, the confirmation includes an Open WhatsApp link. If saving fails, the visitor can retry.

Lead files contain names and phone numbers. Restrict access and set an appropriate retention policy before deploying publicly.
