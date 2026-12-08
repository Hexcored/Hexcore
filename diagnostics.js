(function () {
  function byId(id) { return document.getElementById(id); }
  var lastReport = null;

  function addResult(name, detail, status) {
    var row = document.createElement("div");
    var title = document.createElement("strong");
    var badge = document.createElement("span");
    var description = document.createElement("span");
    row.className = "row";
    title.appendChild(document.createTextNode(name));
    badge.className = "status" + (status === "INFO" ? " info" : "");
    badge.appendChild(document.createTextNode(status));
    description.appendChild(document.createTextNode(detail));
    title.appendChild(badge);
    row.appendChild(title);
    row.appendChild(description);
    byId("results").appendChild(row);
    return {name:name, detail:detail, status:status};
  }

  function runTests() {
    var results = [];
    var firmware = byId("firmware").value;
    var resultsBox = byId("results");
    var typedOK = (typeof Uint8Array !== "undefined" && typeof ArrayBuffer !== "undefined");
    var wasmOK = (typeof WebAssembly !== "undefined");
    var bufferOK = false;
    var allocationOK = false;
    var ua = navigator.userAgent || "unknown";

    byId("state").innerHTML = "RUNNING";
    while (resultsBox.firstChild) { resultsBox.removeChild(resultsBox.firstChild); }

    results.push(addResult("Firmware label", firmware ? "Manual label: " + firmware + ". This is not console firmware attestation." : "No label entered.", "INFO"));
    results.push(addResult("JavaScript", "JavaScript execution is available.", "PASS"));
    results.push(addResult("Typed arrays", typedOK ? "Uint8Array and ArrayBuffer are available." : "Required typed-array APIs are missing.", typedOK ? "PASS" : "FAIL"));
    results.push(addResult("WebAssembly", wasmOK ? "WebAssembly API is present." : "WebAssembly API is not present in this browser.", wasmOK ? "PASS" : "INFO"));

    try {
      var buf = new ArrayBuffer(1024);
      var view = new Uint8Array(buf);
      view[0] = 72;
      view[1023] = 88;
      bufferOK = (view[0] === 72 && view[1023] === 88 && buf.byteLength === 1024);
    } catch (e) { bufferOK = false; }
    results.push(addResult("ArrayBuffer check", bufferOK ? "1 KiB typed-array read/write round-trip passed." : "ArrayBuffer round-trip failed.", bufferOK ? "PASS" : "FAIL"));

    try {
      var blocks = [];
      var i;
      for (i = 0; i < 4; i++) { blocks.push(new Uint8Array(16384)); }
      blocks[0][0] = 1;
      allocationOK = (blocks.length === 4 && blocks[0][0] === 1);
      blocks = null;
    } catch (e2) { allocationOK = false; }
    results.push(addResult("Small allocation check", allocationOK ? "Four bounded 16 KiB allocations succeeded." : "Small allocation check failed.", allocationOK ? "PASS" : "FAIL"));
    results.push(addResult("PS4 exploit status", "Not tested. These checks do not establish a WebKit vulnerability or kernel access.", "INFO"));
    results.push(addResult("Hardware compatibility", "A browser feature test on its own cannot confirm PS4 14.04 exploit compatibility.", "INFO"));

    lastReport = {
      project:"Hexcore",
      version:"0.2",
      generatedAt:(new Date()).toISOString(),
      firmwareLabel:firmware,
      userAgent:ua,
      tests:results
    };
    byId("state").innerHTML = "COMPLETE";
    byId("export").disabled = false;
  }

  byId("run").onclick = runTests;
  byId("export").onclick = function () {
    if (!lastReport) { return; }
    var output = [];
    output.push("HEXCORE DIAGNOSTIC REPORT");
    output.push("Firmware label: " + lastReport.firmwareLabel);
    output.push("Generated: " + lastReport.generatedAt);
    output.push("Browser: " + lastReport.userAgent);
    output.push("");
    var i;
    for (i = 0; i < lastReport.tests.length; i++) {
      var t = lastReport.tests[i];
      output.push("[" + t.status + "] " + t.name + " - " + t.detail);
    }
    byId("report").style.display = "block";
    byId("report").value = output.join("\n");
  };
}());
