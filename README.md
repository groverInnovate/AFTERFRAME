# AFTERFRAME
Recover a blocked view by comparing sound. Lab prototype. Use owned test footage only.

On Node 22.22.3, npm 10.9.8 and Python 3.12 with Google Chrome installed:

```sh
npm ci
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
npm run fixtures:generate
npm run check
npm run dev
```

Keep localhost:5173 open for the browser checks. In a second terminal:

```sh
node tests/design.mjs
node tests/trim.mjs
npm run bench:match
```

See [experiment](docs/validation.md), [design](docs/design.md), [decisions and rights](docs/decisions.md), [status](docs/STATUS.md) and [specification](docs/SPEC.md).
