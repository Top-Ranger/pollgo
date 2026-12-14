// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Marcus Soll
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//	http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

// pollgoCreateCalendar renders a month calendar into the given container.
// getSelected() must return an array of objects { date: "YYYY-MM-DD", times: ["HH:MM", ...] }.
// handlers: {
//   onToggleDay(dateStr),   // the x of a selected day was clicked (removal flow)
//   onAddTime(dateStr),     // a day or the "+" was clicked (open a time picker)
//   onRemoveTime(dateStr, timeStr) // the x of a slot was clicked
// }
// Optional window.PollGoCalendar = { weekdays: [...7 names starting Monday...],
// prevMonth, nextMonth, wholeDay, addTime, remove, calendarWeek, selectMonthYear,
// close, currentMonth }
// customises labels. Clicking the month/year title opens a month/year picker.
// The picker can be closed via its close button, the ESC key or a click
// anywhere outside of it; a "current month" button jumps back to today.
// The month view can be navigated with the left/right arrow keys (unless
// the calendar itself is hidden, e.g. because another poll type is
// selected, the picker is open, cfg.isOverlayOpen() reports an open
// overlay such as the time picker, or a text field is focused).
// calendarWeek is the label of the ISO 8601 week-number column (e.g. "KW").
// Clicking a non-text area of a calendar cell behaves like clicking the "+"
// button; clicking an empty (dateless) cell does nothing.
// Returns an object with refresh() and goTo(dateStr).
function pollgoCreateCalendar(container, getSelected, handlers) {
    if (!container) {
        return null;
    }

    handlers = handlers || {};
    let cfg = window.PollGoCalendar || {};
    let weekdays = cfg.weekdays || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    let prevLabel = cfg.prevMonth || "Previous month";
    let nextLabel = cfg.nextMonth || "Next month";
    let wholeDayLabel = cfg.wholeDay || "whole day";
    let addTimeLabel = cfg.addTime || "Add time";
    let removeLabel = cfg.remove || "Remove";
    let weekLabel = cfg.calendarWeek || "KW";
    let selectMonthYearLabel = cfg.selectMonthYear || "Select month and year";
    let closeLabel = cfg.close || "Close";
    let currentMonthLabel = cfg.currentMonth || "Current month";

    // Short weekday labels for the narrow header cells (2024-01-01 was a
    // Monday); falls back to the full names if localization is unavailable.
    let shortWeekdays = [];
    for (let i = 0; i < 7; i++) {
        let s = "";
        try {
            s = new Date(2024, 0, 1 + i).toLocaleDateString(document.documentElement.lang || "en", { weekday: "short" });
        } catch (e) {
        }
        shortWeekdays.push(s || weekdays[i]);
    }

    let today = new Date();
    let todayStr = pollgoFormatDate(today);
    let viewYear = today.getFullYear();
    let viewMonth = today.getMonth();
    let pickerOpen = false;
    let pickYear = viewYear;
    let pickMonth = viewMonth;

    function closePicker() {
        if (!pickerOpen) { return; }
        pickerOpen = false;
        render();
    }

    function goToPrevMonth() {
        viewMonth--;
        if (viewMonth < 0) {
            viewMonth = 11;
            viewYear--;
        }
        render();
    }

    function goToNextMonth() {
        viewMonth++;
        if (viewMonth > 11) {
            viewMonth = 0;
            viewYear++;
        }
        render();
    }

    document.addEventListener("keydown", function(e) {
        if (e.key === "Escape") {
            closePicker();
            return;
        }
        if (pickerOpen) { return; }
        if (cfg.isOverlayOpen && cfg.isOverlayOpen()) { return; }
        if (container.closest && container.closest("[hidden]")) { return; }
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") { return; }
        let t = e.target;
        if (t && (t.isContentEditable || (t.closest && t.closest("input, textarea, select")))) { return; }
        if (e.key === "ArrowLeft") {
            goToPrevMonth();
        } else {
            goToNextMonth();
        }
        e.preventDefault();
    });

    document.addEventListener("click", function(e) {
        if (!pickerOpen) { return; }
        let t = e.target;
        if (!t || !t.closest) { return; }
        if (t.closest(".pollgo-cal-picker")) { return; }
        if (t.closest(".pollgo-cal-title")) { return; }
        closePicker();
    });

    function pollgoFormatDate(d) {
        let m = ("0" + (d.getMonth() + 1)).slice(-2);
        let day = ("0" + d.getDate()).slice(-2);
        return d.getFullYear() + "-" + m + "-" + day;
    }

    // ISO 8601 week number: week 1 is the week containing the 4th of January,
    // i.e. the week whose Thursday falls in the new year.
    function pollgoIsoWeekNumber(date) {
        let d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
        let dayNum = (d.getUTCDay() + 6) % 7; // Monday = 0 ... Sunday = 6
        d.setUTCDate(d.getUTCDate() - dayNum + 3); // Thursday of the same week
        let firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
        let firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
        firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
        return 1 + Math.round((d - firstThursday) / (7 * 24 * 60 * 60 * 1000));
    }

    function render() {
        container.textContent = "";

        let selected = {};
        let dates = getSelected() || [];
        for (let i = 0; i < dates.length; i++) {
            selected[dates[i].date] = dates[i].times || [];
        }

        let nav = document.createElement("div");
        nav.className = "pollgo-cal-nav";
        let prev = document.createElement("button");
        prev.type = "button";
        prev.textContent = "\u2039";
        prev.setAttribute("aria-label", prevLabel);
        prev.addEventListener("click", function() {
            goToPrevMonth();
        });
        let next = document.createElement("button");
        next.type = "button";
        next.textContent = "\u203A";
        next.setAttribute("aria-label", nextLabel);
        next.addEventListener("click", function() {
            goToNextMonth();
        });
        let title = document.createElement("button");
        title.type = "button";
        title.className = "pollgo-cal-title";
        let lang = document.documentElement.lang || "en";
        title.textContent = new Date(viewYear, viewMonth, 1).toLocaleString(lang, { month: "long", year: "numeric" });
        title.setAttribute("aria-label", selectMonthYearLabel);
        title.setAttribute("aria-expanded", pickerOpen ? "true" : "false");
        title.addEventListener("click", function() {
            if (pickerOpen) {
                closePicker();
            } else {
                pickYear = viewYear;
                pickMonth = viewMonth;
                pickerOpen = true;
                render();
            }
        });
        nav.appendChild(prev);
        nav.appendChild(title);
        nav.appendChild(next);
        container.appendChild(nav);

        if (pickerOpen) {
            container.appendChild(renderPicker(lang));
            scrollPickerToSelection();
            return;
        }

        let table = document.createElement("table");
        table.className = "pollgo-cal";
        let thead = document.createElement("thead");
        let headRow = document.createElement("tr");
        let weekTh = document.createElement("th");
        weekTh.className = "pollgo-cal-week";
        weekTh.textContent = weekLabel;
        headRow.appendChild(weekTh);
        for (let i = 0; i < 7; i++) {
            let th = document.createElement("th");
            th.textContent = shortWeekdays[i];
            th.title = weekdays[i];
            headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        table.appendChild(thead);

        let tbody = document.createElement("tbody");
        let first = new Date(viewYear, viewMonth, 1);
        let offset = (first.getDay() + 6) % 7; // week starts on Monday
        let daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        let day = 1;
        for (let w = 0; w < 6; w++) {
            let tr = document.createElement("tr");
            let weekTd = document.createElement("td");
            weekTd.className = "pollgo-cal-week";
            weekTd.textContent = pollgoIsoWeekNumber(new Date(viewYear, viewMonth, 1 - offset + w * 7));
            tr.appendChild(weekTd);
            for (let dow = 0; dow < 7; dow++) {
                let td = document.createElement("td");
                td.className = "centre";
                if ((w === 0 && dow < offset) || day > daysInMonth) {
                    tr.appendChild(td);
                    continue;
                }
                let dateStr = pollgoFormatDate(new Date(viewYear, viewMonth, day));
                let isSelected = dateStr in selected;

                td.addEventListener("click", function(e) {
                    let t = e.target;
                    if (t.closest && t.closest("button")) { return; }
                    if (t.classList && (t.classList.contains("pollgo-cal-slot-time") || t.classList.contains("pollgo-cal-whole"))) { return; }
                    if (handlers.onAddTime) { handlers.onAddTime(dateStr); }
                });

                let b = document.createElement("button");
                b.type = "button";
                b.className = "pollgo-cal-day";
                b.setAttribute("data-date", dateStr);
                let num = document.createElement("span");
                num.className = "pollgo-cal-num";
                num.textContent = day;
                b.appendChild(num);
                if (isSelected) {
                    b.classList.add("pollgo-cal-selected");
                }
                if (dateStr === todayStr) {
                    b.classList.add("pollgo-cal-today");
                }
                b.addEventListener("click", function() {
                    if (handlers.onAddTime) { handlers.onAddTime(this.getAttribute("data-date")); }
                });
                td.appendChild(b);

                if (isSelected) {
                    let dayRemove = document.createElement("button");
                    dayRemove.type = "button";
                    dayRemove.className = "pollgo-cal-day-remove";
                    dayRemove.textContent = "\u2715";
                    dayRemove.setAttribute("aria-label", removeLabel);
                    dayRemove.setAttribute("title", removeLabel);
                    dayRemove.addEventListener("click", function() {
                        if (handlers.onToggleDay) { handlers.onToggleDay(dateStr); }
                    });
                    td.appendChild(dayRemove);
                }

                let plus = document.createElement("button");
                plus.type = "button";
                plus.className = "pollgo-cal-add";
                plus.textContent = "+";
                plus.setAttribute("aria-label", addTimeLabel);
                plus.setAttribute("title", addTimeLabel);
                plus.addEventListener("click", function() {
                    if (handlers.onAddTime) { handlers.onAddTime(dateStr); }
                });
                td.appendChild(plus);

                if (isSelected) {
                    let slots = selected[dateStr];
                    let slotsBox = document.createElement("span");
                    slotsBox.className = "pollgo-cal-slots";
                    if (slots.length > 0) {
                        for (let s = 0; s < slots.length; s++) {
                            let slotSpan = document.createElement("span");
                            slotSpan.className = "pollgo-cal-slot";
                            let slotText = document.createElement("span");
                            slotText.className = "pollgo-cal-slot-time";
                            slotText.textContent = slots[s];
                            slotSpan.appendChild(slotText);
                            let slotRemove = document.createElement("button");
                            slotRemove.type = "button";
                            slotRemove.className = "pollgo-cal-slot-remove";
                            slotRemove.textContent = "\u2715";
                            slotRemove.setAttribute("aria-label", removeLabel);
                            slotRemove.addEventListener("click", function() {
                                if (handlers.onRemoveTime) { handlers.onRemoveTime(dateStr, slots[s]); }
                            });
                            slotSpan.appendChild(slotRemove);
                            slotsBox.appendChild(slotSpan);
                        }
                    } else {
                        let wholeSpan = document.createElement("span");
                        wholeSpan.className = "pollgo-cal-slot pollgo-cal-whole";
                        wholeSpan.textContent = wholeDayLabel;
                        slotsBox.appendChild(wholeSpan);
                    }
                    td.appendChild(slotsBox);
                }

                tr.appendChild(td);
                day++;
            }
            tbody.appendChild(tr);
            if (day > daysInMonth) {
                break;
            }
        }
        table.appendChild(tbody);
        container.appendChild(table);
    }

    // Month/year picker with scrollable year and month columns (same layout as
    // the time picker): years from currentYear-5 to currentYear+10, the
    // currently displayed month and year preselected. Picking a month
    // navigates to it.
    function renderPicker(lang) {
        let panel = document.createElement("div");
        panel.className = "pollgo-cal-picker";

        let head = document.createElement("div");
        head.className = "pollgo-cal-picker-head";
        let closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "pollgo-cal-picker-close";
        closeBtn.textContent = "✕";
        closeBtn.setAttribute("aria-label", closeLabel);
        closeBtn.setAttribute("title", closeLabel);
        closeBtn.addEventListener("click", function() {
            closePicker();
        });
        head.appendChild(closeBtn);
        panel.appendChild(head);

        let cols = document.createElement("div");
        cols.className = "pollgo-cal-picker-cols";

        let currentYear = today.getFullYear();
        let yearCol = document.createElement("div");
        yearCol.className = "pollgo-cal-picker-col";
        for (let y = currentYear - 5; y <= currentYear + 10; y++) {
            let yb = document.createElement("button");
            yb.type = "button";
            yb.className = "pollgo-cal-picker-option";
            yb.textContent = y;
            if (y === pickYear) {
                yb.classList.add("pollgo-cal-picker-option-sel");
            }
            yb.addEventListener("click", function() {
                pickYear = y;
                render();
            });
            yearCol.appendChild(yb);
        }
        cols.appendChild(yearCol);

        let monthCol = document.createElement("div");
        monthCol.className = "pollgo-cal-picker-col pollgo-cal-picker-col-month";
        for (let m = 0; m < 12; m++) {
            let mb = document.createElement("button");
            mb.type = "button";
            mb.className = "pollgo-cal-picker-option";
            mb.textContent = new Date(2000, m, 1).toLocaleString(lang, { month: "short" });
            mb.title = new Date(2000, m, 1).toLocaleString(lang, { month: "long" });
            if (m === pickMonth) {
                mb.classList.add("pollgo-cal-picker-option-sel");
            }
            mb.addEventListener("click", function() {
                viewYear = pickYear;
                viewMonth = m;
                pickerOpen = false;
                render();
            });
            monthCol.appendChild(mb);
        }
        cols.appendChild(monthCol);

        panel.appendChild(cols);

        let actions = document.createElement("div");
        actions.className = "pollgo-cal-picker-actions";
        let currentBtn = document.createElement("button");
        currentBtn.type = "button";
        currentBtn.className = "pollgo-cal-picker-current";
        currentBtn.textContent = currentMonthLabel;
        currentBtn.addEventListener("click", function() {
            viewYear = today.getFullYear();
            viewMonth = today.getMonth();
            pickerOpen = false;
            render();
        });
        actions.appendChild(currentBtn);
        panel.appendChild(actions);

        return panel;
    }

    // Center the preselected year/month options inside their scrollable columns.
    function scrollPickerToSelection() {
        let cols = container.querySelectorAll(".pollgo-cal-picker-col");
        for (let i = 0; i < cols.length; i++) {
            let sel = cols[i].querySelector(".pollgo-cal-picker-option-sel");
            if (sel) {
                let relTop = sel.offsetTop - cols[i].offsetTop;
                cols[i].scrollTop = Math.max(0, relTop - (cols[i].clientHeight - sel.clientHeight) / 2);
            }
        }
    }

    function goTo(dateStr) {
        if (!dateStr) { return; }
        let parts = dateStr.split("-");
        if (parts.length !== 3) { return; }
        let y = parseInt(parts[0], 10);
        let m = parseInt(parts[1], 10);
        if (isNaN(y) || isNaN(m) || m < 1 || m > 12) { return; }
        viewYear = y;
        viewMonth = m - 1;
        pickerOpen = false;
        render();
    }

    render();

    return {
        refresh: render,
        goTo: goTo
    };
}
