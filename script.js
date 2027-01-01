/* Unearthed waitlist: signup form handling.

   Signups go to MailerLite (account 2894391). Each signup type uses its own
   MailerLite form, and each form adds people to one group:
     creators   -> CREATORS_FORM   (Creators group)
     developers -> DEVELOPERS_FORM (Developers group)
     founding   -> FOUNDING_FORM   (Founding group)

   "Both" is sent to the developers form AND the creators form.
   Developers (and "both") also send their game name. Founding signups send
   their role and, for developers, the game name.

   MailerLite needs two custom fields for this to be saved, with these keys:
     game_name   (text)   the game or games
     role        (text)   creator / dev / both, for the founding form
   To change where a type goes, replace the form number in its address below.
*/
var CREATORS_FORM = "https://assets.mailerlite.com/jsonp/2894391/forms/208326841025431229/subscribe";
var DEVELOPERS_FORM = "https://assets.mailerlite.com/jsonp/2894391/forms/208405149852370051/subscribe";
var FOUNDING_FORM = "https://assets.mailerlite.com/jsonp/2894391/forms/208405185831110535/subscribe";

/* Which MailerLite form(s) a signup goes to. */
function endpointsFor(kind, role) {
  if (kind === "founding") return [FOUNDING_FORM];
  if (role === "both") return [DEVELOPERS_FORM, CREATORS_FORM];
  if (role === "dev") return [DEVELOPERS_FORM];
  return [CREATORS_FORM];
}

(function () {
  "use strict";

  function showError(form, message) {
    var box = form.querySelector(".form-error");
    if (!box) return;
    box.textContent = message;
    box.hidden = !message;
  }

  function showSuccess(form) {
    var wrapper = form.closest(".signup, .founding-signup");
    var success = wrapper && wrapper.querySelector(".success");
    form.hidden = true;
    if (success) {
      success.hidden = false;
      success.focus();
    }
  }

  function currentRole(form) {
    var checked = form.querySelector('input[name="role"]:checked');
    return checked ? checked.value : "";
  }

  /* Show the game name box for developers (and "both"), hide it for creators. */
  function syncGameField(form) {
    var field = form.querySelector(".game-field");
    if (!field) return;
    var role = currentRole(form);
    var needed = role === "dev" || role === "both";
    var input = field.querySelector("input");
    field.hidden = !needed;
    input.required = needed;
    input.disabled = !needed;
  }

  function send(endpoint, fields) {
    var body = new URLSearchParams();
    for (var key in fields) {
      if (fields[key]) body.append("fields[" + key + "]", fields[key]);
    }
    body.append("ml-submit", "1");
    body.append("anticsrf", "true");
    // no-cors: the browser sends the signup but can't read MailerLite's reply,
    // so a request that goes through is treated as success.
    return fetch(endpoint, { method: "POST", mode: "no-cors", body: body });
  }

  function handleSubmit(event) {
    event.preventDefault();
    var form = event.currentTarget;
    showError(form, "");

    syncGameField(form);
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    // Hidden trap field: real people never fill it in, bots often do.
    var trap = form.elements["_gotcha"];
    if (trap && trap.value) {
      showSuccess(form);
      return;
    }

    var kind = form.getAttribute("data-kind") || "";
    var role = currentRole(form);
    var email = form.elements["email"].value.trim();
    var gameInput = form.querySelector(".game-field input");
    var game = gameInput && !gameInput.disabled ? gameInput.value.trim() : "";

    var endpoints = endpointsFor(kind, role);
    var requests = endpoints.map(function (endpoint) {
      var fields = { email: email };
      // The creators form only needs the email. Other forms also get the extras.
      if (endpoint !== CREATORS_FORM || kind === "founding") {
        if (game) fields.game_name = game;
      }
      if (kind === "founding") fields.role = role;
      return send(endpoint, fields);
    });

    var button = form.querySelector('button[type="submit"]');
    var label = button.textContent;
    button.disabled = true;
    button.textContent = "Sending...";

    Promise.all(requests)
      .then(function () {
        showSuccess(form);
      })
      .catch(function () {
        showError(form, "Something went wrong. Please try again in a minute.");
        button.disabled = false;
        button.textContent = label;
      });
  }

  var forms = document.querySelectorAll("form[data-signup]");
  for (var i = 0; i < forms.length; i++) {
    (function (form) {
      form.addEventListener("submit", handleSubmit);
      form.addEventListener("change", function (e) {
        if (e.target && e.target.name === "role") syncGameField(form);
      });
      syncGameField(form);
    })(forms[i]);
  }
})();
