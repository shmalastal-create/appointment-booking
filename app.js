const SCHEDULE_CONFIG = {
  workStart: "08:00",
  workEnd: "15:00",
  slotDurationMinutes: 20,
  breakStart: "11:00",
  breakEnd: "12:00",
  studentIdLength: 8
};

const STORAGE_KEY = "aqsa_defense_bookings_v1";

const COURSES = [
  { id: "MIS-231", title: "برمجة صفحات الويب", doctorIds: ["d1", "d2"] },
  { id: "MIS-232", title: "قواعد البيانات", doctorIds: ["d2", "d3"] },
  { id: "MIS-331", title: "تحليل وتصميم النظم", doctorIds: ["d1", "d3"] }
];

const DOCTORS = [
  {
    id: "d1",
    name: "د. أحمد علي",
    days: [
      { date: "2027-01-10", label: "الأحد" },
      { date: "2027-01-11", label: "الاثنين" }
    ]
  },
  {
    id: "d2",
    name: "د. سارة محمود",
    days: [
      { date: "2027-01-10", label: "الأحد" },
      { date: "2027-01-12", label: "الثلاثاء" }
    ]
  },
  {
    id: "d3",
    name: "د. محمد حسن",
    days: [
      { date: "2027-01-11", label: "الاثنين" },
      { date: "2027-01-13", label: "الأربعاء" }
    ]
  }
];

const state = {
  step: 1,
  courseId: null,
  doctorId: null,
  dayDate: null,
  selectedSlot: null
};

function timeToMinutes(hhmm) {
  const parts = hhmm.split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function pad2(num) {
  return num < 10 ? "0" + num : String(num);
}

function minutesToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return pad2(h) + ":" + pad2(m);
}

function generateScheduleItems() {
  const start = timeToMinutes(SCHEDULE_CONFIG.workStart);
  const end = timeToMinutes(SCHEDULE_CONFIG.workEnd);
  const breakStart = timeToMinutes(SCHEDULE_CONFIG.breakStart);
  const breakEnd = timeToMinutes(SCHEDULE_CONFIG.breakEnd);
  const step = SCHEDULE_CONFIG.slotDurationMinutes;

  const items = [];
  let breakInserted = false;

  for (let cur = start; cur + step <= end; cur += step) {
    const next = cur + step;
    const overlapsBreak = cur < breakEnd && next > breakStart;

    if (overlapsBreak) {
      if (!breakInserted) {
        items.push({
          type: "break",
          label:
            "استراحة من " +
            SCHEDULE_CONFIG.breakStart +
            " إلى " +
            SCHEDULE_CONFIG.breakEnd
        });
        breakInserted = true;
      }
      continue;
    }

    const startStr = minutesToTime(cur);
    const endStr = minutesToTime(next);
    items.push({
      type: "slot",
      id: startStr + "-" + endStr,
      label: startStr + " - " + endStr
    });
  }
  return items;
}

function loadBookings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function saveBookings(bookings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}

function isSlotBooked(courseId, doctorId, dayDate, slotId) {
  return loadBookings().some(function (b) {
    return (
      b.courseId === courseId &&
      b.doctorId === doctorId &&
      b.dayDate === dayDate &&
      b.slotId === slotId
    );
  });
}

function showAlert(type, message) {
  const box = document.getElementById("alertBox");
  box.className = "alert " + type;
  box.textContent = message;
}

function clearAlert() {
  const box = document.getElementById("alertBox");
  box.className = "alert hidden";
  box.textContent = "";
}

function goToStep(stepNum) {
  state.step = stepNum;
  document.querySelectorAll(".panel").forEach(function (p) {
    p.classList.remove("active");
  });
  document.getElementById("step-" + stepNum).classList.add("active");

  document.querySelectorAll(".step-btn").forEach(function (btn) {
    const n = Number(btn.dataset.step);
    btn.classList.toggle("active", n === stepNum);
    btn.disabled = n > stepNum;
  });
}

function renderCourses() {
  const grid = document.getElementById("coursesGrid");
  grid.innerHTML = "";

  COURSES.forEach(function (course) {
    const doctorNames = DOCTORS.filter(function (d) {
      return course.doctorIds.indexOf(d.id) !== -1;
    })
      .map(function (d) {
        return d.name;
      })
      .join("، ");
const card = document.createElement("div");
    card.className = "card";
    card.innerHTML =
      "<div>" +
      '<span class="badge">' + course.id + "</span>" +
      "<h3>" + course.title + "</h3>" +
      "<p>" + doctorNames + "</p>" +
      "</div>" +
      '<button type="button" class="primary-btn">اختيار المساق</button>';

    card.querySelector("button").addEventListener("click", function () {
      state.courseId = course.id;
      state.doctorId = null;
      state.dayDate = null;
      state.selectedSlot = null;
      clearAlert();
      renderDoctors();
      goToStep(2);
    });
    grid.appendChild(card);
  });
}

function renderDoctors() {
  const course = COURSES.find(function (c) {
    return c.id === state.courseId;
  });
  document.getElementById("selectedCourseLabel").textContent =
    "المساق: " + course.title;

  const grid = document.getElementById("doctorsGrid");
  grid.innerHTML = "";

  const filtered = DOCTORS.filter(function (d) {
    return course.doctorIds.indexOf(d.id) !== -1;
  });

  filtered.forEach(function (doc) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML =
      "<div>" +
      '<span class="badge">محاضر</span>' +
      "<h3>" + doc.name + "</h3>" +
      "<p>عدد أيام المناقشة: " + doc.days.length + "</p>" +
      "</div>" +
      '<button type="button" class="primary-btn">اختيار المحاضر</button>';

    card.querySelector("button").addEventListener("click", function () {
      state.doctorId = doc.id;
      state.dayDate = null;
      state.selectedSlot = null;
      clearAlert();
      renderDays();
      goToStep(3);
    });
    grid.appendChild(card);
  });
}

function countAvailableSlots(doctorId, dayDate) {
  const slots = generateScheduleItems().filter(function (i) {
    return i.type === "slot";
  });
  return slots.filter(function (s) {
    return !isSlotBooked(state.courseId, doctorId, dayDate, s.id);
  }).length;
}

function renderDays() {
  const course = COURSES.find(function (c) {
    return c.id === state.courseId;
  });
  const doctor = DOCTORS.find(function (d) {
    return d.id === state.doctorId;
  });
  document.getElementById("selectedDoctorLabel").textContent =
    course.title + " — " + doctor.name;

  const grid = document.getElementById("daysGrid");
  grid.innerHTML = "";

  doctor.days.forEach(function (day) {
    const availCount = countAvailableSlots(doctor.id, day.date);
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML =
      "<div>" +
      "<h3>" + day.date + "</h3>" +
      "<p>" + day.label + "</p>" +
      '<span class="badge">' + availCount + " فترة متاحة</span>" +
      "</div>" +
      '<button type="button" class="primary-btn">اختيار اليوم</button>';

    card.querySelector("button").addEventListener("click", function () {
      state.dayDate = day.date;
      state.selectedSlot = null;
      clearAlert();
      renderSlots();
      goToStep(4);
    });
    grid.appendChild(card);
  });
}

function renderSlots() {
  const course = COURSES.find(function (c) {
    return c.id === state.courseId;
  });
  const doctor = DOCTORS.find(function (d) {
    return d.id === state.doctorId;
  });
  const day = doctor.days.find(function (d) {
    return d.date === state.dayDate;
  });

  document.getElementById("selectedDayLabel").textContent =
    course.title + "، " + doctor.name + "، " + day.label + " " + day.date;
  document.getElementById("scheduleInfo").textContent =
    "الدوام: " + SCHEDULE_CONFIG.workStart + " - " + SCHEDULE_CONFIG.workEnd;

  const container = document.getElementById("slotsContainer");
  container.className = "slots-grid";
  container.innerHTML = "";

  const items = generateScheduleItems();
  items.forEach(function (item) {
    if (item.type === "break") {
      const banner = document.createElement("div");
      banner.className = "break-banner";
      banner.textContent = item.label;
      container.appendChild(banner);
      return;
    }
const booked = isSlotBooked(
      state.courseId,
      state.doctorId,
      state.dayDate,
      item.id
    );
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "slot-btn";

    if (booked) {
      btn.classList.add("booked");
      btn.disabled = true;
      btn.innerHTML = item.label + "<br><small>محجوز</small>";
    } else {
      const isSelected = state.selectedSlot === item.id;
      if (isSelected) btn.classList.add("selected");
      btn.innerHTML =
        item.label + "<br><small>" + (isSelected ? "مختار" : "متاح") + "</small>";
      btn.addEventListener("click", function () {
        state.selectedSlot = item.id;
        clearFieldErrors();
        syncFormWithSlot();
        renderSlots();
      });
    }
    container.appendChild(btn);
  });

  syncFormWithSlot();
}

function syncFormWithSlot() {
  const emptyState = document.getElementById("emptyFormState");
  const form = document.getElementById("bookingForm");
  const slotInput = document.getElementById("selectedSlotDisplay");

  if (!state.selectedSlot) {
    emptyState.classList.remove("hidden");
    form.classList.add("hidden");
    slotInput.value = "";
  } else {
    emptyState.classList.add("hidden");
    form.classList.remove("hidden");
    slotInput.value = state.selectedSlot.replace("-", " إلى ");
  }
}

function setFieldError(fieldId, msg) {
  const errEl = document.querySelector('.error-msg[data-for="' + fieldId + '"]');
  const input = document.getElementById(fieldId);
  if (errEl) errEl.textContent = msg;
  if (input) input.classList.toggle("invalid", Boolean(msg));
}

function clearFieldErrors() {
  document.querySelectorAll(".error-msg").forEach(function (el) {
    el.textContent = "";
  });
  document.querySelectorAll(".field input").forEach(function (inp) {
    inp.classList.remove("invalid");
  });
}

function validateBookingForm() {
  clearFieldErrors();
  let valid = true;

  const name = document.getElementById("studentName").value.trim();
  const studentId = document.getElementById("studentId").value.trim();
  const email = document.getElementById("studentEmail").value.trim();
  const projectTitle = document.getElementById("projectTitle").value.trim();

  const nameRegex = /^[\u0600-\u06FFa-zA-Z\s]+$/;
  if (!name || name.length > 100 || !nameRegex.test(name)) {
    setFieldError(
      "studentName",
      "أدخل الاسم الكامل (3 إلى 100 حرف، حروف فقط بدون أرقام)."
    );
    valid = false;
  }

  const idRegex = new RegExp("^\\d{" + SCHEDULE_CONFIG.studentIdLength + "}$");
  if (!idRegex.test(studentId)) {
    setFieldError(
      "studentId",
      "الرقم الجامعي يجب أن يتكون من " + SCHEDULE_CONFIG.studentIdLength + " أرقام فقط."
    );
    valid = false;
  }

   const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!email ||!emailRegex.test(email)) {
    setFieldError(
      "studentEmail",
      "أدخل بريدًا إلكترونيًا صحيحًا (بحد أقصى 100 حرف)."
    );
    valid = false;
  }

  if (!projectTitle || projectTitle.length > 100) {
    setFieldError("projectTitle", "عنوان المشروع إلزامي (5 إلى 100 حرف).");
    valid = false;
  }

  if (!state.selectedSlot) {
    setFieldError("selectedSlot", "يرجى اختيار فترة زمنية متاحة أولاً.");
    valid = false;
  } else if (
    isSlotBooked(state.courseId, state.doctorId, state.dayDate, state.selectedSlot)
  ) {
    setFieldError("selectedSlot", "هذه الفترة أصبحت محجوزة مسبقًا.");
    valid = false;
  }

  return valid;
}

document.getElementById("bookingForm").addEventListener("submit", function (e) {
  e.preventDefault();
  clearAlert();

  if (!validateBookingForm()) {
    showAlert("error", "يرجى تصحيح الأخطاء الظاهرة في النموذج قبل تأكيد الحجز.");
    return;
  }

  const bookings = loadBookings();
const newBooking = {
    courseId: state.courseId,
    doctorId: state.doctorId,
    dayDate: state.dayDate,
    slotId: state.selectedSlot,
    studentName: document.getElementById("studentName").value.trim(),
    studentId: document.getElementById("studentId").value.trim(),
    email: document.getElementById("studentEmail").value.trim(),
    projectTitle: document.getElementById("projectTitle").value.trim(),
    createdAt: new Date().toISOString()
  };

  bookings.push(newBooking);
  saveBookings(bookings);

  const bookedSlotLabel = state.selectedSlot;
  state.selectedSlot = null;
  e.target.reset();
  renderSlots();
  showAlert(
    "success",
    "تم تأكيد حجز الفترة (" + bookedSlotLabel + ") وحفظها محليًا بنجاح."
  );
});

document.querySelectorAll("[data-back]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    clearAlert();
    const targetStep = Number(btn.dataset.back);
    if (targetStep === 1) renderCourses();
    if (targetStep === 2) renderDoctors();
    if (targetStep === 3) renderDays();
    goToStep(targetStep);
  });
});

renderCourses();
