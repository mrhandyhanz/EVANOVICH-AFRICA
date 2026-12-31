/* ==========================================================================
   I Know Evanovich Africa Foundation — site behaviour
   Vanilla JavaScript, no dependencies. Every block checks for its elements,
   so the same file is safe on every page.
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Escape text before it goes into innerHTML.
  var escapeHtml = function (value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  };

  // "Clean Water" -> "clean-water" (used to match ?program= links).
  var slugify = function (value) {
    return String(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  /* ---------------------------------------------------------------------
     Header: shadow on scroll and mobile menu
     --------------------------------------------------------------------- */
  var header = document.querySelector("[data-header]");
  var menuToggle = document.querySelector("[data-menu-toggle]");
  var mobileMenu = document.querySelector("[data-mobile-menu]");

  if (header) {
    var updateHeader = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
  }

  if (menuToggle && mobileMenu) {
    var setMenu = function (open, returnFocus) {
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      mobileMenu.hidden = !open;
      document.body.classList.toggle("menu-open", open);
      if (!open && returnFocus) menuToggle.focus();
    };

    menuToggle.addEventListener("click", function () {
      setMenu(menuToggle.getAttribute("aria-expanded") !== "true", false);
    });

    mobileMenu.addEventListener("click", function (event) {
      if (event.target.closest("a")) setMenu(false, false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenu(false, true);
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 960 && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenu(false, false);
      }
    });
  }

  /* ---------------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------------- */
  var reveals = document.querySelectorAll(".reveal");

  if (reveals.length) {
    if (!("IntersectionObserver" in window) || reduceMotion) {
      reveals.forEach(function (el) {
        el.classList.add("is-visible");
      });
    } else {
      var revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
      );
      reveals.forEach(function (el) {
        revealObserver.observe(el);
      });
    }
  }

  /* ---------------------------------------------------------------------
     Animated counters
     --------------------------------------------------------------------- */
  var counters = document.querySelectorAll("[data-counter]");

  if (counters.length) {
    var runCounter = function (el) {
      var target = Number(el.getAttribute("data-counter")) || 0;
      var suffix = el.getAttribute("data-suffix") || "";
      var duration = 1200;
      var start = null;

      if (reduceMotion) {
        el.textContent = target.toLocaleString("en-GB") + suffix;
        return;
      }

      var step = function (timestamp) {
        if (start === null) start = timestamp;
        var progress = Math.min((timestamp - start) / duration, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(target * eased).toLocaleString("en-GB") + suffix;
        if (progress < 1) window.requestAnimationFrame(step);
      };

      window.requestAnimationFrame(step);
    };

    if (!("IntersectionObserver" in window)) {
      counters.forEach(runCounter);
    } else {
      var counterObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              runCounter(entry.target);
              counterObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.4 }
      );
      counters.forEach(function (el) {
        counterObserver.observe(el);
      });
    }

    // Screen readers get the final value straight away.
    counters.forEach(function (el) {
      el.setAttribute("aria-label", Number(el.getAttribute("data-counter")).toLocaleString("en-GB"));
    });
  }

  /* ---------------------------------------------------------------------
     Impact slider on the home page
     --------------------------------------------------------------------- */
  var slider = document.getElementById("impact-slider");

  if (slider) {
    var amountOut = document.getElementById("impact-amount");
    var copyOut = document.getElementById("impact-copy");
    var steps = [
      {
        amount: "US$25",
        copy: "Example: school meals and learning supplies for a small group of children."
      },
      {
        amount: "US$75",
        copy: "Example: support for a community medical outreach and transport to care."
      },
      {
        amount: "US$150",
        copy: "Example: repair materials and maintenance for a rural water point."
      }
    ];

    var updateImpact = function () {
      var index = Number(slider.value) - 1;
      var step = steps[index] || steps[0];
      if (amountOut) amountOut.textContent = step.amount;
      if (copyOut) copyOut.textContent = step.copy;
      slider.setAttribute("aria-valuetext", step.amount + ". " + step.copy);
    };

    slider.addEventListener("input", updateImpact);
    updateImpact();
  }

  /* ---------------------------------------------------------------------
     Back to top
     --------------------------------------------------------------------- */
  var backToTop = document.querySelector("[data-back-to-top]");

  if (backToTop) {
    var toggleBackToTop = function () {
      backToTop.hidden = window.scrollY < 600;
    };
    toggleBackToTop();
    window.addEventListener("scroll", toggleBackToTop, { passive: true });
    backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  /* ---------------------------------------------------------------------
     Gallery: filters and lightbox
     --------------------------------------------------------------------- */
  var galleryGrid = document.querySelector("[data-gallery]");

  if (galleryGrid) {
    var filterButtons = document.querySelectorAll("[data-filter]");
    var items = Array.prototype.slice.call(galleryGrid.querySelectorAll("[data-category]"));
    var status = document.querySelector("[data-gallery-status]");

    var applyFilter = function (key) {
      var shown = 0;
      items.forEach(function (item) {
        var match = key === "all" || item.getAttribute("data-category") === key;
        item.hidden = !match;
        if (match) shown += 1;
      });
      filterButtons.forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.getAttribute("data-filter") === key));
      });
      if (status) {
        status.textContent =
          shown + (shown === 1 ? " photo shown." : " photos shown.");
      }
    };

    filterButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        applyFilter(button.getAttribute("data-filter"));
      });
    });

    var dialog = document.getElementById("lightbox");
    if (dialog && typeof dialog.showModal === "function") {
      var dialogImage = dialog.querySelector("[data-lightbox-image]");
      var dialogCaption = dialog.querySelector("[data-lightbox-caption]");
      var dialogCounter = dialog.querySelector("[data-lightbox-counter]");
      var currentList = [];
      var currentIndex = 0;
      var lastTrigger = null;

      var renderSlide = function () {
        var button = currentList[currentIndex];
        if (!button) return;
        var image = button.querySelector("img");
        dialogImage.src = button.getAttribute("data-full");
        dialogImage.alt = image ? image.alt : "";
        dialogCaption.textContent = button.getAttribute("data-caption") || "";
        dialogCounter.textContent = currentIndex + 1 + " / " + currentList.length;
      };

      var openLightbox = function (button) {
        currentList = items.filter(function (item) {
          return !item.hidden;
        });
        currentIndex = currentList.indexOf(button);
        lastTrigger = button;
        renderSlide();
        dialog.showModal();
      };

      var move = function (delta) {
        if (!currentList.length) return;
        currentIndex = (currentIndex + delta + currentList.length) % currentList.length;
        renderSlide();
      };

      items.forEach(function (button) {
        button.addEventListener("click", function () {
          openLightbox(button);
        });
      });

      dialog.querySelector("[data-lightbox-prev]").addEventListener("click", function () {
        move(-1);
      });
      dialog.querySelector("[data-lightbox-next]").addEventListener("click", function () {
        move(1);
      });
      dialog.querySelector("[data-lightbox-close]").addEventListener("click", function () {
        dialog.close();
      });

      dialog.addEventListener("click", function (event) {
        // Click on the backdrop closes the dialog.
        if (event.target === dialog) dialog.close();
      });

      dialog.addEventListener("keydown", function (event) {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          move(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          move(1);
        }
      });

      dialog.addEventListener("close", function () {
        dialogImage.removeAttribute("src");
        if (lastTrigger) lastTrigger.focus();
      });
    }
  }

  /* ---------------------------------------------------------------------
     Donation builder
     The site does not take online payments. The builder writes a clear
     summary and prepares an email so the foundation can confirm the gift.
     To enable a real gateway later, see README.md.
     --------------------------------------------------------------------- */
  var builder = document.getElementById("donation-builder");

  if (builder) {
    var email = builder.getAttribute("data-email") || "";
    var summaryOut = document.getElementById("donation-summary");
    var emailLink = document.getElementById("donation-email");
    var customAmount = document.getElementById("custom-amount");
    var presetAmounts = builder.querySelectorAll('input[name="amount"]');
    var frequencyInputs = builder.querySelectorAll('input[name="frequency"]');
    var purposeSelect = document.getElementById("donation-purpose");
    var methods = builder.querySelectorAll('input[name="method"]');

    var readForm = function () {
      var frequency = builder.querySelector('input[name="frequency"]:checked');
      var amount = builder.querySelector('input[name="amount"]:checked');
      var method = builder.querySelector('input[name="method"]:checked');
      var value = amount ? amount.value : "";
      var custom = customAmount ? customAmount.value.trim() : "";
      // Use the custom amount only when it is a valid positive number.
      if (custom !== "" && Number(custom) > 0) value = custom;
      else if (custom !== "") value = "";

      return {
        frequency: frequency ? frequency.value : "one-time",
        amount: value,
        purpose: purposeSelect ? purposeSelect.options[purposeSelect.selectedIndex].text : "",
        method: method ? method.value : ""
      };
    };

    var buildMessage = function (data) {
      var lines = [
        "Hello I Know Evanovich Africa Foundation,",
        "",
        "I would like to give a " + data.frequency + " donation.",
        "Amount: " + (data.amount ? "US$" + data.amount : "to be agreed"),
        "Program: " + data.purpose,
        "Payment method: " + data.method,
        "",
        "Please send me the correct payment details.",
        ""
      ];
      return lines.join("\n");
    };

    var updateSummary = function () {
      var data = readForm();
      if (summaryOut) {
        summaryOut.innerHTML =
          "Your choice: <strong>" +
          (data.amount ? "US$" + escapeHtml(data.amount) : "amount not set") +
          "</strong>, " +
          escapeHtml(data.frequency) +
          ", for <strong>" +
          escapeHtml(data.purpose) +
          "</strong>.";
      }
      if (emailLink && email) {
        var subject = "Donation enquiry: " + (data.amount ? "US$" + data.amount + " " : "") + data.frequency;
        emailLink.href =
          "mailto:" +
          email +
          "?subject=" +
          encodeURIComponent(subject) +
          "&body=" +
          encodeURIComponent(buildMessage(data));
      }
    };

    builder.addEventListener("change", function (event) {
      if (event.target === customAmount && customAmount.value.trim() !== "") {
        presetAmounts.forEach(function (input) {
          input.checked = false;
        });
      } else if (event.target.name === "amount" && customAmount) {
        // Choosing a preset amount replaces the custom amount.
        customAmount.value = "";
      }
      updateSummary();
    });

    builder.addEventListener("input", function (event) {
      if (event.target === customAmount && customAmount.value.trim() !== "") {
        presetAmounts.forEach(function (input) {
          input.checked = false;
        });
        updateSummary();
      }
    });

    // Silence unused-variable linting for frequencyInputs/methods.
    void frequencyInputs;
    void methods;

    // A program button links here as /donate/?program=clean-water.
    // Preselect that program so the button does the expected thing.
    if (purposeSelect && window.location.search) {
      var wanted = new URLSearchParams(window.location.search).get("program");
      if (wanted) {
        var options = Array.prototype.slice.call(purposeSelect.options);
        var match = options.filter(function (option) {
          return slugify(option.text) === slugify(wanted);
        })[0];
        if (match) purposeSelect.value = match.value;
      }
    }

    updateSummary();
  }

  /* ---------------------------------------------------------------------
     Forms: donation builder is handled above, contact form here
     --------------------------------------------------------------------- */
  var contactForm = document.getElementById("contact-form");

  if (contactForm) {
    var statusBox = document.getElementById("contact-status");
    var endpoint = contactForm.getAttribute("data-endpoint") || "";

    var messages = {
      name: "Please enter your name.",
      email: "Please enter a valid email address.",
      subject: "Please enter a subject.",
      message: "Please write a message of at least 20 characters."
    };

    var showError = function (field, message) {
      var error = document.getElementById(field.id + "-error");
      field.setAttribute("aria-invalid", message ? "true" : "false");
      if (error) error.textContent = message || "";
    };

    var validateField = function (field) {
      var value = field.value.trim();
      var message = "";

      if (field.id === "email") {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) message = messages.email;
      } else if (field.id === "message") {
        if (value.length < 20) message = messages.message;
      } else if (value.length < 2) {
        message = messages[field.id];
      }

      showError(field, message);
      return !message;
    };

    var fields = Array.prototype.slice.call(contactForm.querySelectorAll("input, textarea")).filter(
      function (field) {
        return field.id === "name" || field.id === "email" || field.id === "subject" || field.id === "message";
      }
    );

    // After the first attempt, re-check a field as the visitor types.
    // Errors clear while typing, so the layout does not move under the cursor.
    fields.forEach(function (field) {
      field.addEventListener("input", function () {
        if (field.getAttribute("aria-invalid") === "true") validateField(field);
      });
    });

    var setStatus = function (kind, title, text, link) {
      if (!statusBox) return;
      statusBox.className = "form-status form-status--" + kind;
      statusBox.innerHTML =
        "<h3>" + title + "</h3><p>" + text + "</p>" + (link ? link : "");
      statusBox.hidden = false;
      statusBox.focus();
    };

    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var firstInvalid = null;
      fields.forEach(function (field) {
        if (!validateField(field) && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        firstInvalid.focus();
        setStatus("error", "Please check the form", "Some fields need your attention.");
        return;
      }

      var name = document.getElementById("name").value.trim();
      var emailValue = document.getElementById("email").value.trim();
      var subject = document.getElementById("subject").value.trim();
      var message = document.getElementById("message").value.trim();
      var mailto =
        "mailto:" +
        (contactForm.getAttribute("data-email") || "") +
        "?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent("From: " + name + " <" + emailValue + ">\n\n" + message);

      if (!endpoint) {
        setStatus(
          "info",
          "Your message is ready to send",
          "This site does not send email by itself. Open your email app below to send the message. Nothing is sent until you press send there.",
          '<p><a class="btn btn-gold" href="' + mailto + '">Open email app</a></p>' +
            '<p class="small-note">Or write to us directly at ' +
            escapeHtml(contactForm.getAttribute("data-email") || "") +
            ".</p>"
        );
        return;
      }

      var submitButton = contactForm.querySelector('button[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      setStatus("info", "Sending your message", "Please wait.");

      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name: name, email: emailValue, subject: subject, message: message })
      })
        .then(function (response) {
          if (!response.ok) throw new Error("Request failed");
          contactForm.reset();
          setStatus(
            "ok",
            "Message sent",
            "Thank you, " + escapeHtml(name) + ". We have your message and will reply to " + escapeHtml(emailValue) + "."
          );
        })
        .catch(function () {
          setStatus(
            "error",
            "Message not sent",
            "Something went wrong. Please try again, or email us directly at " +
              escapeHtml(contactForm.getAttribute("data-email") || "") +
              "."
          );
        })
        .finally(function () {
          if (submitButton) submitButton.disabled = false;
        });
    });
  }
})();
