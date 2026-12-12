const SAMPLE = `fn main() -> atom {
    sequence proc[device_io]
        _: atom <- println("Hello, world!")
    produces
        pure :ok
    end
}
`;

const source = document.getElementById("source");
const out = document.getElementById("out");
const status = document.getElementById("status");
const run = document.getElementById("run");

source.value = SAMPLE;

function setBusy(busy) {
  run.disabled = busy;
  status.textContent = busy ? "Running…" : "Idle";
}

async function execute() {
  const program = source.value;
  setBusy(true);
  out.className = "out";
  out.textContent = "";
  try {
    const res = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: program,
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      out.className = "out err";
      out.textContent = text || ("HTTP " + res.status);
      return;
    }
    if (!data.ok) {
      out.className = "out err";
      out.textContent = data.error || text;
      return;
    }
    const bits = [];
    if (data.timed_out) bits.push("(timed out)");
    bits.push("exit status " + data.status);
    const header = bits.join(" · ");
    out.className = data.timed_out ? "out warn" : "out";
    out.textContent = header + "\n\n" + (data.output || "");
  } catch (err) {
    out.className = "out err";
    out.textContent = String(err);
  } finally {
    setBusy(false);
  }
}

run.addEventListener("click", execute);
source.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    execute();
  }
});
