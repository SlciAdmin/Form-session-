/* =========================================================
   CONFIG — fill these in before going live
   ========================================================= */
const CONFIG = {
  // Paste the deployed Google Apps Script Web App URL here
  // (Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone)
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbzqqghzr313ZpHSdkbrSxnF5b_S2cW0sFq47OQqH36cU9bL-TNqGlN5ci7N0SrlvUU8/exec",

  // Your Razorpay Payment Link (from Razorpay Dashboard > Payment Links)
  RAZORPAY_PAYMENT_LINK: "https://rzp.io/rzp/NOLIE2oH",

  AMOUNT_DISPLAY: "₹4,999",

  // Key used to temporarily store this user's form data in their own
  // browser while they are away on the Razorpay payment page.
  STORAGE_KEY: "pendingVirtualAuditSubmission",
};

/* =========================================================
   Element references
   ========================================================= */
const form = document.getElementById("enquiryForm");
const statusMsg = document.getElementById("statusMsg");
const payBtn = document.getElementById("payBtn");
const panelVirtual = document.getElementById("panel-virtual");
const panelAvail = document.getElementById("panel-avail");
const serviceOptions = document.querySelectorAll(".service-option");

/* =========================================================
   Service type toggle (Virtual Audit vs Avail Services)
   ========================================================= */
serviceOptions.forEach((option) => {
  option.addEventListener("click", () => {
    const radio = option.querySelector("input[type=radio]");
    radio.checked = true;
    updateServiceSelection();
  });
});

function updateServiceSelection() {
  serviceOptions.forEach((opt) => {
    const radio = opt.querySelector("input[type=radio]");
    opt.classList.toggle("selected", radio.checked);
  });

  const selected = form.querySelector("input[name=serviceType]:checked");
  clearError("serviceType");

  panelVirtual.hidden = true;
  panelAvail.hidden = true;

  if (!selected) return;

  if (selected.value === "virtual") {
    panelVirtual.hidden = false;
  } else if (selected.value === "avail") {
    panelAvail.hidden = false;
  }
}

/* =========================================================
   Field validation
   ========================================================= */
function showError(field, message) {
  const el = document.getElementById(`err-${field}`);
  if (el) el.textContent = message;
  const input = document.getElementById(field);
  if (input) input.classList.add("invalid");
}

function clearError(field) {
  const el = document.getElementById(`err-${field}`);
  if (el) el.textContent = "";
  const input = document.getElementById(field);
  if (input) input.classList.remove("invalid");
}

function clearAllErrors() {
  ["name", "email", "company", "mobile", "employees", "companyType", "serviceType"]
    .forEach(clearError);
}

function validateForm() {
  clearAllErrors();
  let valid = true;

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const company = document.getElementById("company").value.trim();
  const mobile = document.getElementById("mobile").value.trim();
  const employees = document.getElementById("employees").value.trim();
  const companyType = document.getElementById("companyType").value.trim();
  const serviceType = form.querySelector("input[name=serviceType]:checked");

  if (!name) { showError("name", "Please enter your name."); valid = false; }

  if (!email) {
    showError("email", "Please enter your email.");
    valid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError("email", "Please enter a valid email address.");
    valid = false;
  }

  if (!company) { showError("company", "Please enter your company name."); valid = false; }

  if (!mobile) {
    showError("mobile", "Please enter your mobile number.");
    valid = false;
  } else if (!/^[6-9]\d{9}$/.test(mobile)) {
    showError("mobile", "Enter a valid 10-digit mobile number.");
    valid = false;
  }

  if (!employees || Number(employees) < 1) {
    showError("employees", "Please enter number of employees.");
    valid = false;
  }

  if (!companyType) { showError("companyType", "Please enter type of company."); valid = false; }

  if (!serviceType) { showError("serviceType", "Please choose a service."); valid = false; }

  return valid;
}

/* =========================================================
   Collect form data into a plain object
   ========================================================= */
function collectFormData() {
  const serviceType = form.querySelector("input[name=serviceType]:checked");
  return {
    name: document.getElementById("name").value.trim(),
    email: document.getElementById("email").value.trim(),
    company: document.getElementById("company").value.trim(),
    mobile: document.getElementById("mobile").value.trim(),
    employees: document.getElementById("employees").value.trim(),
    companyType: document.getElementById("companyType").value.trim(),
    serviceType: serviceType ? serviceType.value : "",
    paymentId: "",
    amountPaid: "",
    timestamp: new Date().toISOString(),
  };
}

/* =========================================================
   Send data to Google Sheet via Apps Script Web App
   ========================================================= */
function submitToSheet(data) {
  setStatus("Saving your details…", "loading");

  const body = new URLSearchParams(data);

  // Apps Script web apps don't return normal CORS headers, so we post in
  // "no-cors" mode. The request still reaches the script and gets logged,
  // we just can't read the response body back here.
  return fetch(CONFIG.SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: body.toString(),
  })
    .then(() => {
      setStatus("Thank you! Your details have been submitted.", "success");
      form.reset();
      serviceOptions.forEach((opt) => opt.classList.remove("selected"));
      panelVirtual.hidden = true;
      panelAvail.hidden = true;
    })
    .catch((err) => {
      console.error(err);
      setStatus("Something went wrong while saving. Please try again.", "error");
    });
}

function setStatus(message, type) {
  statusMsg.textContent = message;
  statusMsg.className = "status" + (type ? ` ${type}` : "");
}

/* =========================================================
   Razorpay payment (Virtual Audit path)
   ========================================================= */
payBtn.addEventListener("click", () => {
  if (!validateForm()) {
    setStatus("Please fix the highlighted fields.", "error");
    return;
  }

  const data = collectFormData();

  // Save this user's form data in THEIR OWN browser only. Since this is
  // per-browser storage, every user redirecting to the payment link keeps
  // their own data safely separate from anyone else using the form.
  localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(data));

  const url = new URL(CONFIG.RAZORPAY_PAYMENT_LINK);
  if (data.name) url.searchParams.set("prefill[name]", data.name);
  if (data.email) url.searchParams.set("prefill[email]", data.email);
  if (data.mobile) url.searchParams.set("prefill[contact]", data.mobile);

  setStatus("Redirecting to Razorpay…", "loading");
  window.location.href = url.toString();
});

/* =========================================================
   Handle the return trip from the Razorpay Payment Link
   ========================================================= */
function handlePaymentReturn() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get("razorpay_payment_link_status");

  if (!status) return; // not a return from Razorpay, nothing to do

  const paymentId = params.get("razorpay_payment_id") || "";
  const paymentLinkId = params.get("razorpay_payment_link_id") || "";

  // Clean the URL so a page refresh doesn't re-trigger this logic
  window.history.replaceState({}, document.title, window.location.pathname);

  const saved = localStorage.getItem(CONFIG.STORAGE_KEY);
  if (!saved) {
    setStatus("Payment info received, but your form details were not found. Please refill and contact support with your payment ID: " + paymentId, "error");
    return;
  }

  const data = JSON.parse(saved);

  if (status !== "paid") {
    setStatus("Payment was not completed (" + status + "). Please try again.", "error");
    return;
  }

  data.paymentId = paymentId;
  data.orderId = paymentLinkId;
  data.amountPaid = CONFIG.AMOUNT_DISPLAY;

  submitToSheet(data).then(() => {
    localStorage.removeItem(CONFIG.STORAGE_KEY);
  });
}

handlePaymentReturn();

/* =========================================================
   Avail Services path — plain submit, no payment
   ========================================================= */
form.addEventListener("submit", (e) => {
  e.preventDefault();

  const selected = form.querySelector("input[name=serviceType]:checked");
  if (selected && selected.value === "virtual") {
    // Virtual Audit is handled entirely by the Pay button above.
    return;
  }

  if (!validateForm()) {
    setStatus("Please fix the highlighted fields.", "error");
    return;
  }

  const data = collectFormData();
  submitToSheet(data);
});