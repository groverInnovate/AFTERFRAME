const form = document.querySelector("form");
const message = document.querySelector("p");
async function unlock(input) {
	form.hidden = true;
	message.textContent = input.id
		? "Checking your invitation…"
		: "Opening your workspace…";
	try {
		const res = await fetch("/api/bridge", {
			method: "POST",
			headers: {
				"x-afterframe": "1",
				"x-af-route": "unlock",
				"content-type": "application/json",
			},
			body: JSON.stringify(input),
		});
		if (res.ok) {
			if (sessionStorage.getItem("af-unlocking")) throw Error();
			sessionStorage.setItem("af-unlocking", "1");
			if (!input.id) history.replaceState(null, "", "/");
			location.reload();
			return;
		}
		message.textContent = input.id
			? "This invitation is unavailable. Ask the host for a fresh link."
			: "Check the host code and try again.";
	} catch {
		message.textContent =
			"Couldn’t open this session. Enable cookies and reopen your link in Safari or Chrome.";
	}
	sessionStorage.removeItem("af-unlocking");
	form.hidden = false;
}
form.onsubmit = (e) => {
	e.preventDefault();
	unlock({ code: form.querySelector("input").value.trim() });
};
const [kind, id, key] = location.hash.split("/");
if (kind === "#guest" && id && key) unlock({ id, key });
