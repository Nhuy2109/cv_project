(function () {
  /* ====== CHỈ CẦN SỬA Ở ĐÂY ======
     Thêm ngôn ngữ: thêm một dòng vào LANGS (mã của Google: zh-CN, ja, ko, fr...). */
  var PAGE_LANG = "vi";                       // ngôn ngữ gốc bạn viết trong HTML
  var LANGS = [
    { code: "vi", label: "VI" },
    { code: "en", label: "EN" }
  ];
  /* ================================ */

  var box, cur;

  /* 1. Vùng chứa Google Dịch (ẩn, chỉ để lấy chức năng dịch) */
  var holder = document.createElement("div");
  holder.id = "google_translate_element";
  document.body.appendChild(holder);

  window.googleTranslateElementInit = function () {
    new google.translate.TranslateElement({
      pageLanguage: PAGE_LANG,
      includedLanguages: LANGS.map(function (l) { return l.code; }).join(","),
      autoDisplay: false
    }, "google_translate_element");
  };
  var s = document.createElement("script");
  s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  s.async = true;
  document.head.appendChild(s);

  /* 2. Tự dựng nút tròn (trang mới chỉ cần gắn file này) */
  function buildButton() {
    box = document.getElementById("lang");
    if (!box) {
      var bar = document.querySelector(".topbar");
      if (!bar) return;
      box = document.createElement("div");
      box.className = "lang";
      box.id = "lang";
      box.innerHTML =
        '<button class="lang-btn" type="button" aria-expanded="false" aria-label="Language">' +
        '<span id="lang-cur"></span></button><ul class="lang-list">' +
        LANGS.map(function (l) {
          return '<li><button type="button" data-lang="' + l.code + '">' + l.label + '</button></li>';
        }).join("") + "</ul>";
      bar.appendChild(box);
    }
    box.setAttribute("translate", "no");
    box.classList.add("notranslate");
    box.style.setProperty("--n", LANGS.length);
    cur = document.getElementById("lang-cur");

    box.querySelector(".lang-btn").addEventListener("click", function (e) {
      e.stopPropagation();
      openMenu(!box.classList.contains("open"));
    });
    box.querySelectorAll("[data-lang]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        choose(b.getAttribute("data-lang"));
        openMenu(false);
      });
    });
    document.addEventListener("click", function (e) {
      if (!box.contains(e.target)) openMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") openMenu(false);
    });
  }

  function openMenu(open) {
    box.classList.toggle("open", open);
    box.querySelector(".lang-btn").setAttribute("aria-expanded", open ? "true" : "false");
  }

  function label(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i].label;
    return code.toUpperCase();
  }

  function showActive(code) {
    cur.textContent = label(code);
    box.querySelectorAll("[data-lang]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === code);
    });
  }

  /* 3. Ra lệnh cho Google Dịch (chờ nó tải xong rồi mới dịch) */
  function applyToGoogle(code) {
    var tries = 0;
    var timer = setInterval(function () {
      var combo = document.querySelector(".goog-te-combo");
      if (combo) {
        combo.value = (code === PAGE_LANG) ? "" : code;
        combo.dispatchEvent(new Event("change"));
        clearInterval(timer);
      } else if (++tries > 100) {
        clearInterval(timer);
        console.error("Google Dịch chưa tải được: kiểm tra mạng, hoặc trang đang mở bằng file://");
      }
    }, 100);
  }

   /* Xóa cookie dịch của Google để trở về bản gốc */
  function clearGoogleCookie() {
    var past = "expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    var host = location.hostname;
    document.cookie = "googtrans=; " + past;
    document.cookie = "googtrans=; " + past + "; domain=" + host;
    document.cookie = "googtrans=; " + past + "; domain=." + host;
  }

  function choose(code) {
    showActive(code);
    try { localStorage.setItem("lang", code); } catch (e) {}
    if (code === PAGE_LANG) {
      // Về tiếng Việt: xóa cookie dịch rồi tải lại trang
      clearGoogleCookie();
      if (/googtrans=/.test(document.cookie) || document.documentElement.className.indexOf("translated") !== -1) {
        location.reload();
      }
    } else {
      applyToGoogle(code);
    }
  }

  /* 4. Nhớ ngôn ngữ đã chọn khi mở lại hoặc chuyển trang */
  function init() {
    buildButton();
    if (!box) return;
    var saved = PAGE_LANG;
    try { saved = localStorage.getItem("lang") || PAGE_LANG; } catch (e) {}
    showActive(saved);
    if (saved !== PAGE_LANG) applyToGoogle(saved);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();