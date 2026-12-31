(function () {
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function captureUtm() {
    try {
      var params = new URLSearchParams(window.location.search);
      var kept = new URLSearchParams();
      [
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_content",
        "utm_term",
        "fbclid"
      ].forEach(function (key) {
        var value = params.get(key);
        if (value) kept.set(key, value);
      });
      if (kept.toString()) {
        sessionStorage.setItem("lpTeamUtm", kept.toString());
      }
    } catch (e) {}
  }

  function trackFormSuccess(options) {
    if (typeof fbq !== "function") return;
    if (options.successEvent === "FormSubmit") {
      fbq("trackCustom", "FormSubmit", {
        content_name: options.successContentName || "lp_team_form"
      });
      return;
    }
    if (options.successEvent === "none") return;
    fbq("track", "Lead", {
      content_name: options.leadContentName || "inquiry_form_submit"
    });
  }

  window.initInquiryForm = function (options) {
    options = options || {};
    var form = document.getElementById("lp-team-inquiry-form");
    var successBox = document.getElementById("lp-team-inquiry-success");
    var formError = document.getElementById("lp-team-inquiry-error");
    var submitBtn = document.getElementById("lp-team-inquiry-submit");
    var turnstileHost = document.getElementById("lp-team-turnstile");
    if (!form || !successBox || !formError || !submitBtn) return;

    var turnstileWidgetId = null;
    var turnstileToken = "";
    var successTracked = false;

    captureUtm();

    function clearFieldErrors() {
      form.querySelectorAll(".lp-team-field__error").forEach(function (el) {
        el.hidden = true;
        el.textContent =
          el.getAttribute("data-error-for") === "email"
            ? "入力してください"
            : el.getAttribute("data-error-for") === "turnstile"
              ? "確認を完了してください"
              : el.getAttribute("data-error-for") === "consent"
                ? "同意してください"
                : "入力してください";
      });
      formError.hidden = true;
      formError.textContent = "";
    }

    function showFieldError(name, message) {
      var el = form.querySelector('[data-error-for="' + name + '"]');
      if (!el) return;
      if (message) el.textContent = message;
      el.hidden = false;
    }

    function renderTurnstile() {
      var siteKey =
        (window.INQUIRY_FORM_CONFIG && window.INQUIRY_FORM_CONFIG.turnstileSiteKey) ||
        (window.LP_TEAM_FORM_CONFIG && window.LP_TEAM_FORM_CONFIG.turnstileSiteKey) ||
        "";
      if (!siteKey || !turnstileHost || typeof turnstile === "undefined") return;
      if (turnstileWidgetId !== null) return;
      turnstileWidgetId = turnstile.render(turnstileHost, {
        sitekey: siteKey,
        callback: function (token) {
          turnstileToken = token || "";
          var err = form.querySelector('[data-error-for="turnstile"]');
          if (err) err.hidden = true;
        },
        "expired-callback": function () {
          turnstileToken = "";
        },
        "error-callback": function () {
          turnstileToken = "";
        }
      });
    }

    window.onloadTurnstileCallback = renderTurnstile;
    if (typeof turnstile !== "undefined") {
      renderTurnstile();
    } else {
      var timer = setInterval(function () {
        if (typeof turnstile !== "undefined") {
          clearInterval(timer);
          renderTurnstile();
        }
      }, 200);
      setTimeout(function () {
        clearInterval(timer);
      }, 10000);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      clearFieldErrors();

      var teamName = form.teamName.value.trim();
      var contactName = form.contactName.value.trim();
      var email = form.email.value.trim();
      var teamSizeEl = form.querySelector('input[name="teamSize"]:checked');
      var teamSize = teamSizeEl ? teamSizeEl.value : "";
      var features = Array.prototype.map.call(
        form.querySelectorAll('input[name="features"]:checked'),
        function (el) {
          return el.value;
        }
      );
      var message = form.message.value.trim();
      var website = form.website.value.trim();
      var hasTypeField = !!form.querySelector('input[name="inquiryType"]');
      var typeEl = form.querySelector('input[name="inquiryType"]:checked');
      var inquiryType = typeEl ? typeEl.value : "";
      var consentEl = form.querySelector('input[name="consent"]');
      var hasError = false;

      if (hasTypeField && !inquiryType) {
        showFieldError("inquiryType");
        hasError = true;
      }
      if (consentEl && !consentEl.checked) {
        showFieldError("consent");
        hasError = true;
      }

      if (!teamName) {
        showFieldError("teamName");
        hasError = true;
      }
      if (!contactName) {
        showFieldError("contactName");
        hasError = true;
      }
      if (!email) {
        showFieldError("email");
        hasError = true;
      } else if (!isValidEmail(email)) {
        showFieldError("email", "メールアドレスの形式が正しくありません");
        hasError = true;
      }
      if (!teamSize) {
        showFieldError("teamSize");
        hasError = true;
      }
      if (!features.length && !form.querySelector('[data-optional="features"]')) {
        showFieldError("features");
        hasError = true;
      }
      if (!turnstileToken) {
        showFieldError("turnstile");
        hasError = true;
      }
      if (hasError) return;

      if (inquiryType) {
        message = "お問い合わせ種別：" + inquiryType + (message ? "\n\n" + message : "");
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "送信中…";

      fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamName: teamName,
          contactName: contactName,
          email: email,
          teamSize: teamSize,
          features: features,
          message: message,
          website: website,
          turnstileToken: turnstileToken,
          utm: sessionStorage.getItem("lpTeamUtm") || ""
        })
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { okHttp: res.ok, data: data };
          });
        })
        .then(function (result) {
          if (result.okHttp && result.data && result.data.ok) {
            form.hidden = true;
            successBox.hidden = false;
            if (!successTracked) {
              successTracked = true;
              trackFormSuccess(options);
            }
            return;
          }

          var fieldErrors =
            result.data && result.data.fieldErrors ? result.data.fieldErrors : null;
          if (fieldErrors) {
            Object.keys(fieldErrors).forEach(function (key) {
              showFieldError(key, fieldErrors[key]);
            });
          } else {
            formError.hidden = false;
            formError.textContent =
              "送信できませんでした。お手数ですが、時間をおいてもう一度お試しください。解決しない場合は plusstation.hiro@gmail.com へ直接メールでご連絡ください。";
          }
          if (typeof turnstile !== "undefined" && turnstileWidgetId !== null) {
            turnstile.reset(turnstileWidgetId);
            turnstileToken = "";
          }
        })
        .catch(function () {
          formError.hidden = false;
          formError.textContent =
            "送信できませんでした。お手数ですが、時間をおいてもう一度お試しください。解決しない場合は plusstation.hiro@gmail.com へ直接メールでご連絡ください。";
          if (typeof turnstile !== "undefined" && turnstileWidgetId !== null) {
            turnstile.reset(turnstileWidgetId);
            turnstileToken = "";
          }
        })
        .finally(function () {
          submitBtn.disabled = false;
          submitBtn.textContent = "送信する";
        });
    });
  };
})();
