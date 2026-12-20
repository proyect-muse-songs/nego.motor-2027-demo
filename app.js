(function () {
  'use strict';

  var STORAGE_KEY = 'casa_serena_demo_v1';
  var DRAFT_PREFIX = STORAGE_KEY + '_draft_';
  var HOLD_MS = 180000;
  var PRICE_BUMP_PER_NIGHT = 40;

  var ROOMS = [
    {
      id: 'patio',
      name: 'Habitación Patio',
      photo: 'fotos/patio.webp',
      photoAlt: 'Habitación con cama queen y vista a un patio verde',
      description: 'Una cama queen, una ventana al jardín y desayuno incluido.',
      maxAdults: 2,
      nightlyRate: 240,
      features: 'Cama queen · Vista al jardín interior · Desayuno incluido'
    },
    {
      id: 'mirador',
      name: 'Suite Mirador',
      photo: 'fotos/mirador.webp',
      photoAlt: 'Suite con terraza privada y vista al valle andino',
      description: 'Cama king, sala y terraza privada con vistas al valle. Desayuno incluido.',
      maxAdults: 4,
      nightlyRate: 380,
      features: 'Cama king + sala · Terraza al valle · Desayuno incluido'
    }
  ];

  var STATUS_META = {
    aprobado: { label: 'Confirmada', payment: 'Cobrado', badge: 'badge-aprobado', alert: 'alert-ok' },
    pendiente: { label: 'En verificación', payment: 'Pendiente', badge: 'badge-pendiente', alert: 'alert-warn' },
    rechazado: { label: 'Por confirmar', payment: 'Rechazado', badge: 'badge-rechazado', alert: 'alert-err' },
    tardio: { label: 'Fallida', payment: 'Devolución pendiente', badge: 'badge-rechazado', alert: 'alert-err' },
    cancelada: { label: 'Cancelada', payment: 'Devolución pendiente', badge: 'badge-expirado', alert: 'alert-exp' },
    devuelta: { label: 'Fallida', payment: 'Devuelto', badge: 'badge-expirado', alert: 'alert-exp' },
    cancelada_sin_reembolso: { label: 'Cancelada', payment: 'Sin devolución', badge: 'badge-expirado', alert: 'alert-exp' },
    cancelada_devuelta: { label: 'Cancelada', payment: 'Devuelto', badge: 'badge-expirado', alert: 'alert-exp' },
    expirado: { label: 'Expirada', payment: 'Sin cobro', badge: 'badge-expirado', alert: 'alert-exp' }
  };

  var GUEST_MESSAGES = {
    pendiente: ['Pago pendiente', 'Estamos verificando tu pago', 'Aún no hay una reserva confirmada. Espera la actualización y no vuelvas a pagar.'],
    rechazado: ['Pago rechazado', 'No pudimos completar el pago', 'No se aplicó ningún cargo. Puedes volver a intentarlo con esta misma estancia.'],
    tardio: ['Devolución pendiente', 'La habitación ya no está disponible', 'La reserva no llegó a confirmarse. La devolución del pago de prueba está pendiente.'],
    cancelada: ['Reserva cancelada', 'Tu estancia quedó cancelada', 'La habitación se liberó y la devolución del pago de prueba está pendiente.'],
    cancelada_sin_reembolso: ['Reserva cancelada', 'Tu estancia quedó cancelada', 'La habitación se liberó. El plazo de devolución ya había terminado.'],
    devuelta: ['Devolución completada', 'La devolución quedó registrada', 'La devolución del pago de prueba se completó y no hay una reserva activa.'],
    cancelada_devuelta: ['Devolución completada', 'La devolución quedó registrada', 'Tu reserva sigue cancelada y la devolución del pago de prueba se completó.'],
    expirado: ['Tiempo agotado', 'La cotización venció', 'Vuelve a consultar las fechas para actualizar el precio y la disponibilidad.'],
    unavailable: ['Reserva no disponible', 'No encontramos esa reserva', 'Abre el enlace en el navegador donde hiciste la prueba o vuelve a las habitaciones.']
  };

  var DESK_FILTERS = {
    confirmed: ['aprobado'],
    pending: ['pendiente'],
    refund: ['tardio', 'cancelada'],
    refunded: ['devuelta', 'cancelada_devuelta']
  };

  var state = {
    deskId: null,
    deskDateNotice: null,
    activeSearch: null,
    activeQuote: null,
    currentOpId: null,
    recoveryMessage: ''
  };

  var timerHandle = null;

  var dom = {
    liveRegion: document.getElementById('live-region'),
    syncBadge: document.getElementById('sync-badge'),
    btnResetDemo: document.getElementById('btn-reset-demo'),

    searchForm: document.getElementById('search-form'),
    checkin: document.getElementById('checkin'),
    checkout: document.getElementById('checkout'),
    adults: document.getElementById('adults'),
    scenario: document.getElementById('scenario'),
    searchFeedback: document.getElementById('search-feedback'),

    resultsSection: document.getElementById('results-section'),
    resultsSummary: document.getElementById('results-summary'),
    resultsState: document.getElementById('results-state'),
    roomsGrid: document.getElementById('rooms-grid'),

    reviewSection: document.getElementById('review-section'),
    holdTimer: document.getElementById('hold-timer'),
    btnSimPrice: document.getElementById('btn-sim-price'),
    btnSimSellout: document.getElementById('btn-sim-sellout'),
    btnSimExpire: document.getElementById('btn-sim-expire'),
    reviewSummary: document.getElementById('review-summary'),
    checkoutPhoto: document.getElementById('checkout-photo'),
    checkoutRoom: document.getElementById('checkout-room'),
    checkoutTotal: document.getElementById('checkout-total'),
    checkoutNightly: document.getElementById('checkout-nightly'),
    checkoutCancellation: document.getElementById('checkout-cancellation'),
    priceChangeBox: document.getElementById('price-change-box'),
    priceChangeText: document.getElementById('price-change-text'),
    btnAcceptPrice: document.getElementById('btn-accept-price'),
    expiredBox: document.getElementById('expired-box'),
    btnRefreshAvail: document.getElementById('btn-refresh-avail'),
    acceptTerms: document.getElementById('accept-terms'),
    gatewayForm: document.getElementById('gateway-form'),
    btnPay: document.getElementById('btn-pay'),
    gatewayFeedback: document.getElementById('gateway-feedback'),

    operationSection: document.getElementById('operation-section'),
    stayConfirmation: document.getElementById('stay-confirmation'),
    stayPhoto: document.getElementById('stay-photo'),
    stayRoom: document.getElementById('stay-room'),
    staySummary: document.getElementById('stay-summary'),
    stayLocator: document.getElementById('stay-locator'),
    cancelReservation: document.getElementById('cancel-reservation'),
    cancelTerms: document.getElementById('cancel-terms'),
    recoveryTools: document.getElementById('recovery-tools'),
    recoveryFallback: document.getElementById('recovery-fallback'),
    recoveryUrl: document.getElementById('recovery-url'),
    recoveryCopyStatus: document.getElementById('recovery-copy-status'),
    guestStatus: document.getElementById('guest-status'),
    guestStatusLabel: document.getElementById('guest-status-label'),
    guestStatusHeading: document.getElementById('guest-status-heading'),
    guestStatusMessage: document.getElementById('guest-status-message'),
    guestStatusSummary: document.getElementById('guest-status-summary'),
    operationDetails: document.getElementById('operation-details'),
    operationDisclosure: document.getElementById('operation-disclosure'),
    opRecoveryNote: document.getElementById('op-recovery-note'),
    opCode: document.getElementById('op-code'),
    opBadge: document.getElementById('op-badge'),
    opDetails: document.getElementById('op-details'),
    opChargeNote: document.getElementById('op-charge-note'),
    opPendingActions: document.getElementById('op-pending-actions'),
    btnResolveApprove: document.getElementById('btn-resolve-approve'),
    btnResolveReject: document.getElementById('btn-resolve-reject'),
    btnRetryRejected: document.getElementById('btn-retry-rejected'),
    btnCancelOperation: document.getElementById('btn-cancel-operation'),
    btnRefundOperation: document.getElementById('btn-refund-operation'),
    btnNewSearch: document.getElementById('btn-new-search'),

    receptionPanel: document.getElementById('reception-panel'),
    deskSearch: document.getElementById('desk-search'),
    deskFilter: document.getElementById('desk-filter'),
    deskDetails: document.getElementById('desk-details'),
    deskHeading: document.getElementById('desk-detail-heading'),
    deskDetailBody: document.getElementById('desk-detail-body'),
    receptionCounts: document.getElementById('reception-counts'),
    receptionList: document.getElementById('reception-list')
  };

  function announce(text) {
    dom.liveRegion.textContent = '';
    setTimeout(function () {
      dom.liveRegion.textContent = text;
    }, 20);
  }

  function flashSync(text) {
    dom.syncBadge.textContent = text;
    setTimeout(function () {
      dom.syncBadge.textContent = 'Sincronizado';
    }, 1800);
  }

  function formatDateISO(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1).padStart(2, '0');
    var d = String(date.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function parseDateISO(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return null;
    var y = Number(parts[0]);
    var m = Number(parts[1]);
    var d = Number(parts[2]);
    if (!y || !m || !d) return null;
    var dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function formatDateShort(iso) {
    var dt = parseDateISO(iso);
    if (!dt) return iso;
    return dt.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function diffNights(checkinISO, checkoutISO) {
    var a = parseDateISO(checkinISO);
    var b = parseDateISO(checkoutISO);
    if (!a || !b) return 0;
    var utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcB - utcA) / 86400000);
  }

  function formatPEN(amount) {
    return 'S/ ' + Number(amount).toLocaleString('es-PE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function randomCode(prefix) {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = '';
    for (var i = 0; i < 6; i += 1) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return prefix + '-' + out;
  }

  function clearEl(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function createEl(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function appendSummaryItem(dl, label, value) {
    var wrap = createEl('div');
    wrap.appendChild(createEl('dt', '', label));
    wrap.appendChild(createEl('dd', '', value));
    dl.appendChild(wrap);
  }

  function readStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { version: 1, updatedAt: 0, operations: [] };
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.operations)) {
        return { version: 1, updatedAt: 0, operations: [] };
      }
      parsed.operations = parsed.operations.filter(function (op) {
        return op && typeof op.id === 'string' &&
          Object.prototype.hasOwnProperty.call(STATUS_META, op.status);
      });
      return parsed;
    } catch (e) {
      return { version: 1, updatedAt: 0, operations: [] };
    }
  }

  function writeStore(store) {
    store.updatedAt = Date.now();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      return true;
    } catch (e) {
      announce('No se pudo guardar en almacenamiento local.');
      return false;
    }
  }

  function mutateStore(mutator) {
    var fresh = readStore();
    var result = mutator(fresh);
    return { result: result, saved: writeStore(fresh) };
  }

  function saveDraft(quote) {
    try {
      localStorage.setItem(DRAFT_PREFIX + quote.quoteId, JSON.stringify(quote));
      return true;
    } catch (error) {
      dom.gatewayFeedback.textContent = 'No se puede guardar la operación en este navegador.';
      dom.gatewayFeedback.hidden = false;
      return false;
    }
  }

  function readDraft(id) {
    try {
      var quote = JSON.parse(localStorage.getItem(DRAFT_PREFIX + id));
      return quote && quote.quoteId === id && Number.isFinite(quote.expiresAt) ? quote : null;
    } catch (error) {
      return null;
    }
  }

  function removeDraft(id) {
    try {
      localStorage.removeItem(DRAFT_PREFIX + id);
    } catch (error) {
      announce('No se pudo limpiar el borrador local.');
    }
  }

  function getHashOpId() {
    var hash = window.location.hash || '';
    var match = hash.match(/^#op=([A-Z0-9-]+)$/i);
    return match ? match[1].toUpperCase() : null;
  }

  function setHashOpId(opId) {
    if (opId) {
      var target = '#op=' + opId;
      if (window.location.hash !== target) {
        window.history.replaceState(null, '', target);
      }
    } else {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (e) {
        if (window.location.hash) window.location.hash = '';
      }
    }
  }

  function setDefaultDates() {
    var today = new Date();
    var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    var checkout = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 3);
    dom.checkin.min = formatDateISO(today);
    dom.checkin.value = formatDateISO(tomorrow);
    dom.checkout.min = formatDateISO(tomorrow);
    dom.checkout.value = formatDateISO(checkout);
    dom.adults.value = '2';
    dom.scenario.value = 'normal';
  }

  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function startTimer() {
    stopTimer();
    updateTimerDisplay();
    timerHandle = setInterval(function () {
      if (!state.activeQuote || state.activeQuote.expired) {
        stopTimer();
        return;
      }
      if (Date.now() >= state.activeQuote.expiresAt) {
        expireActiveQuote();
        return;
      }
      updateTimerDisplay();
    }, 1000);
  }

  function updateTimerDisplay() {
    if (!state.activeQuote) return;
    if (state.activeQuote.expired) {
      dom.holdTimer.textContent = 'Tiempo agotado';
      return;
    }
    var remainingSec = Math.max(0, Math.ceil((state.activeQuote.expiresAt - Date.now()) / 1000));
    var mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    var ss = String(remainingSec % 60).padStart(2, '0');
    dom.holdTimer.textContent = 'Tiempo para completar · ' + mm + ':' + ss;
  }

  function showSearchError(msg) {
    dom.searchFeedback.textContent = msg;
    dom.searchFeedback.hidden = false;
  }

  function clearSearchError() {
    dom.searchFeedback.textContent = '';
    dom.searchFeedback.hidden = true;
  }

  function runSearch(e) {
    if (e) e.preventDefault();
    clearSearchError();
    dom.gatewayFeedback.hidden = true;

    var checkin = dom.checkin.value;
    var checkout = dom.checkout.value;
    var adults = Number(dom.adults.value);
    var scenario = dom.scenario.value;
    var nights = diffNights(checkin, checkout);

    if (!checkin || !checkout) {
      showSearchError('Selecciona fecha de entrada y salida.');
      return;
    }
    if (checkin < dom.checkin.min) {
      showSearchError('Selecciona una fecha de entrada desde hoy.');
      return;
    }
    if (nights < 1) {
      showSearchError('La fecha de salida debe ser posterior a la entrada.');
      return;
    }
    if (nights > 30) {
      showSearchError('La estancia máxima en la demo es de 30 noches.');
      return;
    }

    stopTimer();
    state.activeQuote = null;
    state.currentOpId = null;
    state.recoveryMessage = '';
    setHashOpId(null);

    state.activeSearch = {
      checkin: checkin,
      checkout: checkout,
      nights: nights,
      adults: adults,
      scenario: scenario
    };

    renderAll();
    announce('Consulta actualizada para ' + nights + (nights === 1 ? ' noche.' : ' noches.'));
    return true;
  }

  function selectRoom(room) {
    if (!state.activeSearch) return;
    var s = state.activeSearch;
    state.activeQuote = {
      quoteId: randomCode('OP'),
      roomId: room.id,
      roomName: room.name,
      checkin: s.checkin,
      checkout: s.checkout,
      nights: s.nights,
      adults: s.adults,
      baseNightlyRate: room.nightlyRate,
      nightlyRate: room.nightlyRate,
      previousTotal: room.nightlyRate * s.nights,
      total: room.nightlyRate * s.nights,
      priceChanged: false,
      priceAccepted: true,
      lastRoom: s.scenario === 'ultima',
      expiresAt: Date.now() + HOLD_MS,
      expired: false
    };
    state.currentOpId = null;
    state.recoveryMessage = '';
    setHashOpId(null);
    dom.acceptTerms.checked = false;
    dom.gatewayFeedback.hidden = true;

    if (saveDraft(state.activeQuote)) setHashOpId(state.activeQuote.quoteId);
    startTimer();
    renderAll();
    dom.reviewSection.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    document.getElementById('review-heading').focus({ preventScroll: true });
    announce('Seleccionaste ' + room.name + '. Revisa condiciones para continuar.');
  }

  function simulatePriceChange() {
    if (!state.activeQuote || state.activeQuote.expired) return;
    var q = state.activeQuote;
    q.previousTotal = q.total;
    q.nightlyRate += PRICE_BUMP_PER_NIGHT;
    q.total = q.nightlyRate * q.nights;
    q.priceChanged = true;
    q.priceAccepted = false;
    saveDraft(q);
    dom.gatewayFeedback.hidden = true;
    renderReview();
    announce('Tarifa actualizada a ' + formatPEN(q.total) + '. Requiere aceptación.');
  }

  function acceptPriceChange() {
    if (!state.activeQuote || state.activeQuote.expired) return;
    state.activeQuote.priceAccepted = true;
    saveDraft(state.activeQuote);
    dom.gatewayFeedback.hidden = true;
    renderReview();
    announce('Nuevo total aceptado.');
  }

  function expireActiveQuote() {
    if (!state.activeQuote || state.activeQuote.expired) return;
    stopTimer();
    var q = state.activeQuote;
    q.expired = true;
    q.expiresAt = Date.now();
    saveDraft(q);

    withBookingLock(function () {
      mutateStore(function (store) {
        var exists = store.operations.some(function (op) {
          return op.quoteId === q.quoteId;
        });
        if (!exists) {
          var now = Date.now();
          store.operations.unshift({
            id: q.quoteId,
            quoteId: q.quoteId,
            holdExpiresAt: q.expiresAt,
            status: 'expirado',
            roomId: q.roomId,
            roomName: q.roomName,
            checkin: q.checkin,
            checkout: q.checkout,
            nights: q.nights,
            adults: q.adults,
            nightlyRate: q.nightlyRate,
            total: q.total,
            priceChanged: q.priceChanged,
            chargeRef: null,
            chargesCount: 0,
            resolvedFromPending: false,
            note: 'Retención vencida antes de completar el pago.',
            createdAt: now,
            updatedAt: now
          });
        }
      });
    });

    renderAll();
    announce('La cotización expiró. Vuelve a consultar disponibilidad.');
  }

  function getSelectedOutcome() {
    var checked = dom.gatewayForm.querySelector('input[name="gateway-outcome"]:checked');
    return checked ? checked.value : 'aprobado';
  }

  function withBookingLock(task) {
    if (navigator.locks) {
      return navigator.locks.request(STORAGE_KEY, task);
    }
    dom.gatewayFeedback.textContent = 'Abre la demo como archivo local en una versión actual de Chrome para procesar pagos simulados.';
    dom.gatewayFeedback.hidden = false;
    announce(dom.gatewayFeedback.textContent);
  }

  function cancellationDeadline(checkin) {
    return Date.parse(checkin + 'T15:00:00-05:00') - 86400000;
  }

  function cancellationTerms(checkin) {
    var localDate = new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima', dateStyle: 'medium', timeStyle: 'short'
    }).format(cancellationDeadline(checkin));
    return 'Devolución completa hasta el ' + localDate + ' (hora de Lima).';
  }

  function sameRoomAndDates(op, quote) {
    return op.roomId === quote.roomId &&
      op.checkin === quote.checkin && op.checkout === quote.checkout;
  }

  function consumesLastRoom(op, quote) {
    return op.roomId === quote.roomId &&
      op.checkin < quote.checkout && quote.checkin < op.checkout &&
      (op.status === 'aprobado' || op.status === 'pendiente');
  }

  function handlePaymentSubmit(e) {
    e.preventDefault();
    dom.gatewayFeedback.hidden = true;

    var q = state.activeQuote;
    if (!q) return;

    if (q.expired || Date.now() >= q.expiresAt) {
      expireActiveQuote();
      return;
    }

    if (q.priceChanged && !q.priceAccepted) {
      dom.gatewayFeedback.textContent = 'Debes aceptar el nuevo total antes de pagar.';
      dom.gatewayFeedback.hidden = false;
      return;
    }

    if (!dom.acceptTerms.checked) {
      dom.gatewayFeedback.textContent = 'Debes aceptar las condiciones de estancia.';
      dom.gatewayFeedback.hidden = false;
      dom.acceptTerms.focus();
      return;
    }

    var outcome = getSelectedOutcome();

    withBookingLock(function () {
      submitPayment(q, outcome);
    });
  }

  function submitPayment(q, outcome) {
    if (state.activeQuote !== q || q.expired) return;
    if (Date.now() >= q.expiresAt) {
      expireActiveQuote();
      return;
    }
    if (q.soldOut) {
      dom.gatewayFeedback.textContent = 'La habitación dejó de estar disponible. Consulta otras fechas.';
      dom.gatewayFeedback.hidden = false;
      return;
    }
    if (!readDraft(q.quoteId)) {
      openOperationById(q.quoteId, true);
      return;
    }

    var outcomeRes = mutateStore(function (store) {
      var previous = store.operations.find(function (op) {
        return op.quoteId === q.quoteId;
      });
      var active = store.operations.find(function (op) {
        return (op.status === 'pendiente' || op.status === 'aprobado') && sameRoomAndDates(op, q);
      });
      if (active || (previous && previous.status !== 'rechazado')) {
        return { op: active || previous, reused: true };
      }
      if (q.lastRoom && store.operations.some(function (op) {
        return consumesLastRoom(op, q);
      })) {
        return { soldOut: true };
      }

      var now = Date.now();
      var chargeRef = outcome === 'rechazado' ? null : randomCode('CHG');
      var chargesCount = outcome === 'aprobado' || outcome === 'tardio' ? 1 : 0;
      var attempts = (previous && previous.attempts || 0) + 1;
      var note = outcome === 'aprobado'
        ? 'La estancia quedó confirmada con el pago simulado.'
        : outcome === 'pendiente'
          ? 'Estamos verificando la reserva. No vuelvas a pagar.'
          : 'Operación rechazada por la pasarela simulada. Sin cobro aplicado.';
      if (outcome === 'tardio') note = 'Llegó un cobro simulado después de perder el cupo. La estancia no se confirmó y la devolución está pendiente.';

      var op = {
        id: previous ? previous.id : q.quoteId,
        quoteId: q.quoteId,
        status: outcome,
        attempts: attempts,
        locator: outcome === 'aprobado' ? randomCode('LIM') : null,
        lastRoom: q.lastRoom,
        holdExpiresAt: q.expiresAt,
        roomId: q.roomId,
        roomName: q.roomName,
        checkin: q.checkin,
        checkout: q.checkout,
        nights: q.nights,
        adults: q.adults,
        nightlyRate: q.nightlyRate,
        total: q.total,
        priceChanged: q.priceChanged,
        chargeRef: chargeRef,
        chargesCount: chargesCount,
        resolvedFromPending: false,
        note: note,
        createdAt: previous ? previous.createdAt : now,
        updatedAt: now
      };
      if (previous) {
        store.operations[store.operations.indexOf(previous)] = op;
      } else {
        store.operations.unshift(op);
      }
      return { op: op, reused: false };
    });

    if (outcomeRes.result.soldOut) {
      dom.gatewayFeedback.textContent = 'La última habitación ya no está disponible. Consulta otras fechas.';
      dom.gatewayFeedback.hidden = false;
      q.soldOut = true;
      saveDraft(q);
      renderReview();
      return;
    }

    if (!outcomeRes.saved) {
      dom.gatewayFeedback.textContent = 'No se pudo guardar la operación. No se realizó ningún cobro simulado.';
      dom.gatewayFeedback.hidden = false;
      return;
    }

    var savedOp = outcomeRes.result.op;
    removeDraft(q.quoteId);
    stopTimer();
    state.activeQuote = null;
    state.currentOpId = savedOp.id;
    state.recoveryMessage = outcomeRes.result.reused
      ? 'Ya había una operación para esta habitación y estas fechas. Se recuperó su estado sin un nuevo cobro.'
      : '';
    setHashOpId(savedOp.id);
    renderAll();
    dom.operationSection.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    var resultHeading = savedOp.status === 'aprobado' ? 'stay-heading' : 'guest-status-heading';
    document.getElementById(resultHeading).focus({ preventScroll: true });
    announce('Operación ' + savedOp.id + ' en estado ' + STATUS_META[savedOp.status].label + '.');
  }

  function resolvePendingOperation(opId, targetStatus) {
    withBookingLock(function () { applyPendingResolution(opId, targetStatus); });
  }

  function applyPendingResolution(opId, targetStatus) {
    var res = mutateStore(function (store) {
      var op = null;
      for (var i = 0; i < store.operations.length; i += 1) {
        if (store.operations[i].id === opId) {
          op = store.operations[i];
          break;
        }
      }
      if (!op) return { changed: false, reason: 'missing' };
      if (op.status !== 'pendiente') {
        return { changed: false, reason: 'already_resolved', op: op };
      }

      op.status = targetStatus;
      op.updatedAt = Date.now();
      op.resolvedFromPending = true;

      if (targetStatus === 'aprobado') {
        if (!op.chargeRef) op.chargeRef = randomCode('CHG');
        op.chargesCount = 1;
        op.locator = randomCode('LIM');
        op.note = 'Pendiente confirmado reutilizando ' + op.chargeRef + ' sin segundo cobro.';
      } else {
        op.chargesCount = 0;
        op.chargeRef = null;
        op.note = 'Pendiente marcado como rechazado. Retención liberada sin cobro.';
      }
      return { changed: true, op: op };
    });

    renderAll();
    if (!res.saved) return;
    if (res.result.changed) {
      var label = STATUS_META[targetStatus].label;
      announce('Operación ' + opId + ' actualizada a ' + label + ' sin segundo cobro.');
      flashSync('Estado actualizado');
    } else if (res.result.reason === 'already_resolved') {
      announce('La operación ' + opId + ' ya estaba resuelta.');
    }
  }

  function openOperationById(opId, fromRecovery) {
    var store = readStore();
    var found = null;
    for (var i = 0; i < store.operations.length; i += 1) {
      if (store.operations[i].id === opId) {
        found = store.operations[i];
        break;
      }
    }

    stopTimer();
    state.activeQuote = null;

    var draft = readDraft(opId);
    if (draft && (!found || (found.status === 'rechazado' && !draft.expired && draft.expiresAt > Date.now()))) {
      state.currentOpId = null;
      state.recoveryMessage = '';
      state.activeSearch = {
        checkin: draft.checkin, checkout: draft.checkout, nights: draft.nights,
        adults: draft.adults, scenario: draft.lastRoom ? 'ultima' : 'normal'
      };
      dom.checkin.value = draft.checkin;
      dom.checkout.value = draft.checkout;
      dom.adults.value = String(draft.adults);
      dom.scenario.value = state.activeSearch.scenario;
      state.activeQuote = draft;
      dom.acceptTerms.checked = false;
      if (!draft.expired && Date.now() >= draft.expiresAt) expireActiveQuote();
      if (!draft.expired) startTimer();
      renderAll();
      return;
    }

    if (found) {
      state.currentOpId = found.id;
      state.recoveryMessage = fromRecovery
        ? 'Operación ' + found.id + ' recuperada desde almacenamiento local y enlace.'
        : '';
      setHashOpId(found.id);
    } else {
      state.currentOpId = null;
      state.recoveryMessage = fromRecovery
        ? 'No se encontró la operación ' + opId + ' en este navegador.'
        : '';
      if (fromRecovery) setHashOpId(null);
    }

    renderAll();
  }

  function retryRejectedOperation() {
    var store = readStore();
    var op = null;
    for (var i = 0; i < store.operations.length; i += 1) {
      if (store.operations[i].id === state.currentOpId) {
        op = store.operations[i];
        break;
      }
    }
    if (!op || op.status !== 'rechazado') return;
    if (op.checkin < dom.checkin.min) {
      showSearchError('La fecha original ya pasó. Selecciona una nueva estancia.');
      dom.checkin.focus();
      return;
    }

    var room = ROOMS.filter(function (r) { return r.id === op.roomId; })[0] || ROOMS[0];
    dom.checkin.value = op.checkin;
    dom.checkout.value = op.checkout;
    dom.adults.value = String(op.adults);
    var scenario = op.lastRoom ? 'ultima' : 'normal';
    dom.scenario.value = scenario;

    state.activeSearch = {
      checkin: op.checkin,
      checkout: op.checkout,
      nights: op.nights,
      adults: op.adults,
      scenario: scenario
    };
    selectRoom(room);
    var quote = state.activeQuote;
    removeDraft(quote.quoteId);
    quote.quoteId = op.quoteId;
    quote.previousTotal = op.total;
    quote.priceChanged = quote.total !== op.total;
    quote.priceAccepted = !quote.priceChanged;
    if (saveDraft(quote)) setHashOpId(quote.quoteId);
    renderReview();
  }

  function resetDemo() {
    stopTimer();
    try {
      localStorage.removeItem(STORAGE_KEY);
      Object.keys(localStorage).filter(function (key) {
        return key.startsWith(DRAFT_PREFIX);
      }).forEach(function (key) { localStorage.removeItem(key); });
    } catch (e) {
      // ignore
    }
    state.activeSearch = null;
    state.activeQuote = null;
    state.currentOpId = null;
    state.recoveryMessage = '';
    setHashOpId(null);
    setDefaultDates();
    clearSearchError();
    dom.gatewayFeedback.hidden = true;
    dom.acceptTerms.checked = false;
    renderAll();
    flashSync('Demo vaciada');
    announce('Demo vaciada y sincronizada.');
  }

  function focusBookingDates() {
    document.getElementById('booking').scrollIntoView({ block: 'start' });
    dom.checkin.focus({ preventScroll: true });
  }

  function renderAvailabilityMessage(title, message, retry) {
    dom.resultsState.hidden = false;
    var panel = createEl('div', 'availability-message');
    panel.setAttribute('role', retry ? 'alert' : 'status');
    panel.appendChild(createEl('h3', '', title));
    panel.appendChild(createEl('p', '', message));
    document.getElementById('results-heading').textContent = 'Tu búsqueda';
    var button = createEl('button', 'btn-primary', retry ? 'Reintentar consulta' : 'Cambiar fechas');
    button.type = 'button';
    button.addEventListener('click', retry ? function () {
      dom.scenario.value = 'normal';
      if (runSearch()) document.getElementById('results-heading').focus();
    } : focusBookingDates);
    panel.appendChild(button);
    dom.resultsState.appendChild(panel);
  }

  function renderResults() {
    var s = state.activeSearch;
    if (!s) {
      dom.resultsSection.hidden = true;
      return;
    }

    dom.resultsSection.hidden = false;
    document.getElementById('results-heading').textContent = 'Habitaciones disponibles';
    dom.resultsSummary.textContent =
      formatDateShort(s.checkin) + ' → ' + formatDateShort(s.checkout) +
      ' · ' + s.nights + (s.nights === 1 ? ' noche' : ' noches') +
      ' · ' + s.adults + (s.adults === 1 ? ' adulto' : ' adultos');

    clearEl(dom.resultsState);
    clearEl(dom.roomsGrid);

    if (s.adults > 2) {
      renderAvailabilityMessage('¿Viajas en grupo?', 'Para tres o más huéspedes, consulta con el hotel. Esta demo admite hasta dos huéspedes por reserva.');
      return;
    }

    if (s.scenario === 'error') {
      renderAvailabilityMessage('No pudimos consultar las habitaciones', 'No fue posible verificar la disponibilidad. Puedes volver a intentar con las mismas fechas.', true);
      return;
    }

    if (s.scenario === 'sin_cupo') {
      renderAvailabilityMessage('Sin cupo para estas fechas', 'Prueba con otras fechas para ver qué habitaciones puedes reservar.');
      return;
    }

    if (s.scenario === 'ultima' && readStore().operations.some(function (op) {
      return consumesLastRoom(op, { roomId: ROOMS[0].id, checkin: s.checkin, checkout: s.checkout });
    })) {
      renderAvailabilityMessage('La última habitación ya no está disponible', 'Consulta otras fechas para continuar.');
      return;
    }

    dom.resultsState.hidden = true;

    var rooms = s.scenario === 'ultima' ? ROOMS.slice(0, 1) : ROOMS;
    rooms.forEach(function (room) {
      var fits = s.adults <= room.maxAdults;
      var total = room.nightlyRate * s.nights;
      var isSelected = state.activeQuote && state.activeQuote.roomId === room.id;

      var card = createEl('article', 'room-card' + (isSelected ? ' is-selected' : ''));
      card.id = 'result-' + room.id;
      card.appendChild(roomPhoto(room));
      var top = createEl('div', 'room-top');

      var info = createEl('div');
      info.appendChild(createEl('h3', '', room.name));
      info.appendChild(createEl('p', 'room-meta', room.features));
      top.appendChild(info);

      if (fits && s.scenario === 'ultima') {
        top.appendChild(createEl('span', 'badge badge-ultima', 'Última habitación'));
      }
      card.appendChild(top);

      var priceBlock = createEl('div', 'price-block');
      var priceText = createEl('div');
      priceText.appendChild(createEl('div', 'price-total', formatPEN(total)));
      priceText.appendChild(createEl('div', 'price-sub', 'Total por ' + s.nights + (s.nights === 1 ? ' noche' : ' noches') + ' · ' + formatPEN(room.nightlyRate) + ' por noche'));
      priceBlock.appendChild(priceText);

      var btn = createEl('button', isSelected ? 'btn-secondary' : 'btn-primary',
        !fits ? 'Máx. ' + room.maxAdults + ' adultos' : (isSelected ? 'Revisar estancia' : 'Elegir habitación'));
      btn.type = 'button';
      btn.disabled = !fits;
      btn.addEventListener('click', function () {
        if (state.activeQuote && state.activeQuote.roomId === room.id) {
          document.getElementById('review-heading').focus();
        } else {
          selectRoom(room);
        }
      });
      priceBlock.appendChild(btn);

      card.appendChild(priceBlock);
      dom.roomsGrid.appendChild(card);
    });
  }

  function renderReview() {
    var q = state.activeQuote;
    if (!q) {
      dom.reviewSection.hidden = true;
      return;
    }

    dom.reviewSection.hidden = false;
    updateTimerDisplay();

    var room = ROOMS.find(function (item) { return item.id === q.roomId; });
    dom.checkoutPhoto.src = room ? room.photo : 'fotos/hero.webp';
    dom.checkoutPhoto.alt = room ? room.photoAlt : 'Casa Serena entre montañas';
    dom.checkoutRoom.textContent = q.roomName;
    dom.checkoutTotal.textContent = formatPEN(q.total);
    dom.checkoutNightly.textContent = q.nights + (q.nights === 1 ? ' noche a ' : ' noches a ') +
      formatPEN(q.nightlyRate) + ' por noche';
    dom.checkoutCancellation.textContent = cancellationTerms(q.checkin);

    clearEl(dom.reviewSummary);
    appendSummaryItem(dom.reviewSummary, 'Llegada', formatDateShort(q.checkin));
    appendSummaryItem(dom.reviewSummary, 'Salida', formatDateShort(q.checkout));
    appendSummaryItem(dom.reviewSummary, 'Huéspedes', q.adults === 1 ? '1 huésped' : q.adults + ' huéspedes');

    if (q.priceChanged && !q.priceAccepted) {
      dom.priceChangeBox.hidden = false;
      dom.priceChangeBox.className = 'alert alert-warn';
      dom.priceChangeText.textContent =
        'La tarifa cambió de ' + formatPEN(q.previousTotal) + ' a ' + formatPEN(q.total) +
        '. Acepta el nuevo total para habilitar el pago.';
      dom.btnAcceptPrice.hidden = false;
      dom.btnAcceptPrice.disabled = q.expired;
    } else if (q.priceChanged && q.priceAccepted) {
      dom.priceChangeBox.hidden = false;
      dom.priceChangeBox.className = 'alert alert-info';
      dom.priceChangeText.textContent = 'Nuevo total aceptado: ' + formatPEN(q.total) + '.';
      dom.btnAcceptPrice.hidden = true;
    } else {
      dom.priceChangeBox.hidden = true;
    }

    dom.expiredBox.hidden = !q.expired;
    dom.btnSimSellout.hidden = !q.lastRoom;
    dom.btnSimSellout.disabled = q.expired || q.soldOut;
    if (q.soldOut) {
      dom.gatewayFeedback.textContent = 'La habitación dejó de estar disponible. Consulta otras fechas.';
      dom.gatewayFeedback.hidden = false;
    }

    dom.btnSimPrice.disabled = q.expired;
    dom.btnSimExpire.disabled = q.expired;
    dom.acceptTerms.disabled = q.expired;

    var needsPriceAccept = q.priceChanged && !q.priceAccepted;
    dom.btnPay.disabled = q.expired || q.soldOut || needsPriceAccept;
    dom.btnPay.textContent = 'Simular pago de ' + formatPEN(q.total);
  }

  function renderStayConfirmation(op) {
    var confirmed = Boolean(op && op.status === 'aprobado' && op.locator);
    dom.stayConfirmation.hidden = !confirmed;
    dom.guestStatus.hidden = confirmed;
    dom.operationDisclosure.hidden = false;
    dom.operationDisclosure.textContent = confirmed
      ? 'Detalles de la reserva y cancelación' : 'Detalles y controles de prueba';
    dom.operationSection.classList.toggle('confirmed-section', confirmed);
    dom.operationSection.setAttribute('aria-labelledby', confirmed ? 'stay-heading' : 'guest-status-heading');
    if (!confirmed) {
      renderGuestStatus(op);
      return;
    }

    var room = ROOMS.find(function (item) { return item.id === op.roomId; });
    dom.stayPhoto.src = room ? room.photo : 'fotos/hero.webp';
    dom.stayPhoto.alt = room ? room.photoAlt : 'Casa Serena entre montañas';
    dom.stayRoom.textContent = op.roomName + ' · ' +
      op.nights + (op.nights === 1 ? ' noche' : ' noches') + ' · ' +
      op.adults + (op.adults === 1 ? ' huésped' : ' huéspedes');
    dom.stayLocator.textContent = op.locator;
    document.getElementById('stay-pending-change').hidden = !op.stayAdjustment;

    clearEl(dom.staySummary);
    appendSummaryItem(dom.staySummary, 'Llegada', formatDateShort(op.checkin));
    appendSummaryItem(dom.staySummary, 'Salida', formatDateShort(op.checkout));
    appendSummaryItem(dom.staySummary, 'Total simulado', formatPEN(op.total));
  }

  function renderGuestStatus(op) {
    var status = op ? op.status : 'unavailable';
    var copy = GUEST_MESSAGES[status] || GUEST_MESSAGES.unavailable;
    dom.guestStatus.dataset.status = status;
    dom.guestStatusLabel.textContent = copy[0];
    dom.guestStatusHeading.textContent = copy[1];
    dom.guestStatusMessage.textContent = copy[2];

    clearEl(dom.guestStatusSummary);
    if (!op) return;
    appendSummaryItem(dom.guestStatusSummary, 'Habitación', op.roomName);
    appendSummaryItem(dom.guestStatusSummary, 'Llegada y salida', formatDateShort(op.checkin) + ' – ' + formatDateShort(op.checkout));
    appendSummaryItem(dom.guestStatusSummary, 'Total simulado', formatPEN(op.total));
  }

  function saveStayConfirmation() {
    var op = readStore().operations.find(function (item) { return item.id === state.currentOpId; });
    if (!op || op.status !== 'aprobado' || !op.locator) return;

    var confirmation = [
      'Casa Serena · Reserva confirmada de prueba',
      'Código de reserva: ' + op.locator,
      'Habitación: ' + op.roomName,
      'Llegada: ' + formatDateShort(op.checkin),
      'Salida: ' + formatDateShort(op.checkout),
      'Huéspedes: ' + op.adults,
      'Total simulado: ' + formatPEN(op.total),
      cancellationTerms(op.checkin),
      'Simulación local. No se realizó ningún cargo real.'
    ].join('\n');
    var url = URL.createObjectURL(new Blob([confirmation], { type: 'text/plain;charset=utf-8' }));
    var download = createEl('a');
    download.href = url;
    download.download = 'Casa-Serena-' + op.locator + '.txt';
    download.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderOperation(store) {
    if (!state.currentOpId && !state.recoveryMessage) {
      dom.operationSection.hidden = true;
      return;
    }

    var op = null;
    if (state.currentOpId) {
      for (var i = 0; i < store.operations.length; i += 1) {
        if (store.operations[i].id === state.currentOpId) {
          op = store.operations[i];
          break;
        }
      }
    }

    var recordKey = op ? op.id + ':' + op.status : '';
    dom.recoveryTools.hidden = !op;
    dom.cancelReservation.hidden = !op || op.status !== 'aprobado' || Boolean(op.stayAdjustment);
    if (!dom.cancelReservation.hidden) {
      dom.cancelTerms.textContent = Date.now() <= cancellationDeadline(op.checkin)
        ? 'Si cancelas ahora, se registrará la devolución completa del pago de prueba.'
        : 'El plazo de devolución terminó. Si cancelas, se liberará la habitación.';
    }
    if (dom.operationDetails.dataset.record !== recordKey) {
      dom.operationDetails.open = false;
      dom.cancelReservation.open = false;
      dom.recoveryFallback.hidden = true;
      dom.recoveryCopyStatus.textContent = '';
      dom.operationDetails.dataset.record = recordKey;
    }
    dom.operationSection.hidden = false;
    renderStayConfirmation(op);
    dom.btnCancelOperation.hidden = true;
    dom.btnRefundOperation.hidden = true;

    if (state.recoveryMessage) {
      dom.opRecoveryNote.textContent = state.recoveryMessage;
      dom.opRecoveryNote.hidden = false;
    } else {
      dom.opRecoveryNote.hidden = true;
    }

    if (!op) {
      dom.opCode.textContent = '—';
      dom.opBadge.textContent = 'No disponible';
      dom.opBadge.className = 'badge badge-expirado';
      clearEl(dom.opDetails);
      dom.opChargeNote.className = 'alert alert-exp';
      dom.opChargeNote.textContent = 'No hay datos locales para esta operación.';
      dom.opPendingActions.hidden = true;
      dom.btnRetryRejected.hidden = true;
      return;
    }

    var meta = STATUS_META[op.status] || STATUS_META.expirado;
    dom.opCode.textContent = '#op=' + op.id;
    dom.opBadge.textContent = meta.label;
    dom.opBadge.className = 'badge ' + meta.badge;

    clearEl(dom.opDetails);
    appendSummaryItem(dom.opDetails, 'Operación', op.id);
    appendSummaryItem(dom.opDetails, 'Estado del pago', meta.payment);
    if (op.locator) appendSummaryItem(dom.opDetails, 'Localizador', op.locator);
    if (op.locator) appendSummaryItem(dom.opDetails, 'Condiciones', cancellationTerms(op.checkin));
    if (op.attempts) appendSummaryItem(dom.opDetails, 'Intentos de pago', op.attempts);
    appendSummaryItem(dom.opDetails, 'Habitación', op.roomName);
    appendSummaryItem(dom.opDetails, 'Fechas', formatDateShort(op.checkin) + ' → ' + formatDateShort(op.checkout));
    appendSummaryItem(dom.opDetails, 'Huéspedes', op.adults + (op.adults === 1 ? ' adulto' : ' adultos') + ' · ' + op.nights + (op.nights === 1 ? ' noche' : ' noches'));
    appendSummaryItem(dom.opDetails, 'Total en soles', formatPEN(op.total));
    appendSummaryItem(
      dom.opDetails,
      'Cobros registrados',
      op.chargesCount + (op.chargeRef ? ' (' + op.chargeRef + ')' : ' (sin cobro)')
    );

    dom.opChargeNote.className = 'alert ' + meta.alert;
    dom.opChargeNote.textContent = op.note;

    dom.opPendingActions.hidden = op.status !== 'pendiente';
    dom.btnRetryRejected.hidden = op.status !== 'rechazado';
    dom.btnCancelOperation.hidden = op.status !== 'aprobado';
    dom.btnRefundOperation.hidden = op.status !== 'tardio' && op.status !== 'cancelada';
  }

  function deskButton(label, style, action) {
    var button = createEl('button', style, label);
    button.type = 'button';
    button.addEventListener('click', action);
    return button;
  }

  function openDeskOperation(opId) {
    state.deskId = opId;
    renderReception(readStore());
    dom.deskHeading.focus({ preventScroll: true });
    dom.deskDetails.scrollIntoView({ block: 'nearest' });
  }

  function addDeskReview(op, isRefund) {
    var review = createEl('details', 'desk-action-review');
    review.appendChild(createEl('summary', 'btn-primary',
      isRefund ? 'Revisar devolución' : 'Revisar cancelación'));
    var message;
    if (isRefund) {
      message = 'Se registrará una devolución simulada de ' + formatPEN(op.total) + '.';
    } else if (Date.now() <= cancellationDeadline(op.checkin)) {
      message = 'Se liberará la habitación y quedará por devolver ' + formatPEN(op.total) + '.';
    } else {
      message = 'Se liberará la habitación. El plazo de devolución ya terminó.';
    }
    review.appendChild(createEl('p', '', message));
    review.appendChild(deskButton(
      isRefund ? 'Registrar devolución simulada' : 'Confirmar cancelación simulada',
      isRefund ? 'btn-primary' : 'btn-danger-soft',
      function () { changeAfterPayment(isRefund ? 'refund' : 'cancel', op.id); }
    ));
    dom.deskDetailBody.appendChild(review);
  }

  function deskDateInput(id, label, value) {
    var field = createEl('label', '', label);
    field.htmlFor = id;
    var input = createEl('input');
    input.id = id;
    input.type = 'date';
    input.value = value;
    input.required = true;
    field.appendChild(input);
    return { field: field, input: input };
  }

  function stayChangeQuote(op, checkin, checkout) {
    var nights = diffNights(checkin, checkout);
    var totalCents = Math.round(op.nightlyRate * 100) * nights;
    return { nights: nights, total: totalCents / 100, delta: (totalCents - Math.round(op.total * 100)) / 100 };
  }

  function stayChangeLabel(delta) {
    if (delta > 0) return 'Cobro adicional';
    if (delta < 0) return 'Devolución parcial';
    return 'Sin diferencia';
  }

  function currentLimaDate() {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  }

  function stayAdjustmentConflict(store, op, change) {
    var target = { roomId: op.roomId, checkin: change.checkin, checkout: change.checkout };
    return store.operations.some(function (item) {
      return item.id !== op.id && consumesLastRoom(item, target);
    });
  }

  function finishStayAdjustment(op, change, status) {
    change.status = status;
    change.resolvedAt = Date.now();
    op.stayChanges = (op.stayChanges || []).concat(change);
    delete op.stayAdjustment;
    op.updatedAt = change.resolvedAt;
    if (status === 'failed') return;
    op.checkin = change.checkin;
    op.checkout = change.checkout;
    op.nights = change.newNights;
    op.total = change.total;
    if (change.delta > 0) op.chargesCount = (op.chargesCount || 0) + 1;
  }

  function showStayAdjustmentResult(op, change, status) {
    state.deskDateNotice = {
      id: op.id,
      text: status === 'failed'
        ? (change.delta > 0 ? 'Cobro rechazado. ' : 'No se pudo devolver la diferencia. ') +
          'La reserva conserva sus fechas y su total.'
        : change.reference
          ? 'Estancia actualizada. ' + stayChangeLabel(change.delta) + ': ' + formatPEN(Math.abs(change.delta)) + ' · Movimiento simulado.'
          : 'Fechas actualizadas. El total y el código de reserva se mantienen.'
    };
    renderAll();
    dom.deskHeading.focus({ preventScroll: true });
  }

  function resolveStayAdjustment(opId, reference, status, feedback) {
    withBookingLock(function () {
      var fresh = readStore();
      var current = fresh.operations.find(function (item) { return item.id === opId; });
      var adjustment = current && current.stayAdjustment;
      if (!adjustment || current.status !== 'aprobado' || adjustment.reference !== reference) {
        feedback.textContent = 'Este intento ya se resolvió. Abre de nuevo el detalle para ver el estado actual.';
        return;
      }
      if (status === 'completed' && (adjustment.checkin < currentLimaDate() ||
          stayAdjustmentConflict(fresh, current, adjustment))) {
        feedback.textContent = 'Las fechas propuestas ya no se pueden confirmar. Mantén la reserva actual marcando el intento como fallido.';
        return;
      }
      finishStayAdjustment(current, adjustment, status);
      if (!writeStore(fresh)) {
        feedback.textContent = 'No se pudo registrar el resultado en este navegador.';
        return;
      }
      showStayAdjustmentResult(current, adjustment, status);
    });
  }

  function renderPendingStayAdjustment(op) {
    var change = op.stayAdjustment;
    var refund = change.delta < 0;
    var panel = createEl('section', 'desk-adjustment-pending');
    panel.append(
      createEl('span', 'badge badge-pendiente', refund ? 'Devolución en proceso' : 'Cobro en verificación'),
      createEl('h3', '', refund ? 'Devolución parcial pendiente' : 'Cobro adicional pendiente'),
      createEl('p', '', 'La reserva conserva sus fechas y su total hasta resolver este intento.')
    );
    var summary = createEl('dl', 'desk-change-amounts');
    appendSummaryItem(summary, 'Total vigente', formatPEN(change.previousTotal));
    appendSummaryItem(summary, 'Total propuesto', formatPEN(change.total));
    appendSummaryItem(summary, 'Diferencia pendiente', formatPEN(Math.abs(change.delta)));
    panel.append(summary, createEl('p', '', 'Fechas propuestas: ' +
      formatDateShort(change.checkin) + ' – ' + formatDateShort(change.checkout)));
    panel.appendChild(createEl('small', '', 'Referencia ' + change.reference + ' · Simulación'));
    var feedback = createEl('p', 'desk-date-feedback');
    feedback.setAttribute('role', 'alert');
    var actions = createEl('div', 'action-row');
    actions.append(
      deskButton(refund ? 'Confirmar devolución' : 'Confirmar cobro', 'btn-primary', function () {
        resolveStayAdjustment(op.id, change.reference, 'completed', feedback);
      }),
      deskButton(refund ? 'Marcar devolución fallida' : 'Marcar cobro rechazado', 'btn-secondary', function () {
        resolveStayAdjustment(op.id, change.reference, 'failed', feedback);
      })
    );
    panel.append(feedback, actions);
    dom.deskDetailBody.appendChild(panel);
  }

  function renderStayChangeHistory(op) {
    if (!op.stayChanges || !op.stayChanges.length) return;
    var history = createEl('section', 'desk-change-history');
    history.appendChild(createEl('h3', '', 'Historial de cambios de estancia'));
    op.stayChanges.slice().reverse().forEach(function (change) {
      var row = createEl('article', 'desk-change-entry');
      var heading = createEl('div', 'desk-change-heading');
      var failed = change.status === 'failed';
      heading.append(
        createEl('strong', '', failed
          ? (change.delta > 0 ? 'Cobro rechazado' : 'Devolución fallida')
          : stayChangeLabel(change.delta)),
        createEl('strong', '', failed ? 'S/ 0.00 aplicado' : change.delta === 0 ? 'S/ 0.00' :
          (change.delta > 0 ? '+' : '−') + formatPEN(Math.abs(change.delta)))
      );
      row.append(
        heading,
        createEl('p', '', failed
          ? 'Diferencia sin aplicar: ' + formatPEN(Math.abs(change.delta)) + ' · La estancia vigente no cambió.'
          : change.oldNights + ' → ' + change.newNights + ' noches · ' +
            formatDateShort(change.checkin) + ' – ' + formatDateShort(change.checkout)),
        createEl('small', '', change.reference
          ? change.reference + ' · Movimiento simulado'
          : 'Fechas actualizadas sin movimiento de dinero')
      );
      history.appendChild(row);
    });
    dom.deskDetailBody.appendChild(history);
  }

  function addDeskDateEditor(op) {
    var editor = createEl('details', 'desk-date-editor');
    var previous = (op.stayChanges || []).at(-1);
    var retry = previous && previous.status === 'failed' ? previous : null;
    editor.appendChild(createEl('summary', 'btn-secondary', retry ? 'Reintentar ajuste' : 'Cambiar fechas'));
    var form = createEl('form', 'desk-date-form');
    var fields = createEl('div', 'desk-date-fields');
    var arrival = deskDateInput('desk-new-arrival', 'Nueva llegada', retry ? retry.checkin : op.checkin);
    var departure = deskDateInput('desk-new-departure', 'Nueva salida', retry ? retry.checkout : op.checkout);
    var today = currentLimaDate();
    arrival.input.min = today;
    departure.input.min = today;
    fields.append(arrival.field, departure.field);
    var preview = createEl('div', 'desk-date-preview');
    preview.setAttribute('aria-live', 'polite');
    var feedback = createEl('p', 'alert alert-err desk-date-feedback');
    feedback.setAttribute('role', 'alert');
    feedback.hidden = true;
    var submit = createEl('button', 'btn-primary', 'Guardar nuevas fechas');
    submit.type = 'submit';
    var simulation = createEl('details', 'desk-adjustment-controls');
    simulation.appendChild(createEl('summary', '', 'Resultado de prueba'));
    var outcomeLabel = createEl('label', '', 'Simular movimiento');
    outcomeLabel.htmlFor = 'desk-adjustment-outcome';
    var outcome = createEl('select');
    outcome.id = 'desk-adjustment-outcome';
    [['completed', 'Completado'], ['pending', 'Pendiente'], ['failed', 'Rechazado o fallido']].forEach(function (option) {
      var item = createEl('option', '', option[1]);
      item.value = option[0];
      outcome.appendChild(item);
    });
    simulation.append(outcomeLabel, outcome);
    function updatePreview() {
      feedback.hidden = true;
      var checkin = arrival.input.value;
      var checkout = departure.input.value;
      var quote = stayChangeQuote(op, checkin, checkout);
      clearEl(preview);
      simulation.hidden = !quote.delta || quote.nights < 1 || quote.nights > 30;
      if (!checkin || !checkout || quote.nights < 1 || quote.nights > 30) {
        preview.textContent = 'Elige una estancia de 1 a 30 noches para ver la diferencia.';
        submit.textContent = 'Guardar cambio de estancia';
        return;
      }
      var amounts = createEl('dl', 'desk-change-amounts');
      appendSummaryItem(amounts, 'Total actual', formatPEN(op.total));
      appendSummaryItem(amounts, 'Nuevo total', formatPEN(quote.total));
      appendSummaryItem(amounts, stayChangeLabel(quote.delta), formatPEN(Math.abs(quote.delta)));
      preview.append(
        createEl('p', '', quote.nights + (quote.nights === 1 ? ' noche · ' : ' noches · ') + formatPEN(op.nightlyRate) + ' por noche'),
        amounts
      );
      submit.textContent = quote.delta > 0 ? 'Guardar y simular cobro'
        : quote.delta < 0 ? 'Guardar y simular devolución'
        : 'Guardar nuevas fechas';
    }
    arrival.input.addEventListener('input', updatePreview);
    departure.input.addEventListener('input', updatePreview);
    form.append(
      createEl('p', '', 'Ajusta la estancia con la tarifa original por noche. La diferencia se registra como un cobro o una devolución de prueba.'),
      fields, preview, feedback, simulation, submit
    );
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var checkin = arrival.input.value;
      var checkout = departure.input.value;
      function showDateError(message) {
        feedback.textContent = message;
        feedback.hidden = false;
      }
      var proposed = stayChangeQuote(op, checkin, checkout);
      if (checkin < currentLimaDate() || proposed.nights < 1 || proposed.nights > 30) {
        showDateError('Elige fechas vigentes y una estancia de 1 a 30 noches.');
        return;
      }
      if (checkin === op.checkin && checkout === op.checkout) {
        showDateError('Elige fechas distintas a las de la reserva actual.');
        return;
      }
      var requestedOutcome = outcome.value;
      withBookingLock(function () {
        var fresh = readStore();
        var current = fresh.operations.find(function (item) { return item.id === op.id; });
        if (!current || current.status !== 'aprobado' || current.stayAdjustment ||
            current.checkin !== op.checkin || current.checkout !== op.checkout || current.total !== op.total) {
          showDateError('La reserva cambió en otra pestaña. Abre de nuevo su detalle.');
          return;
        }
        if (stayAdjustmentConflict(fresh, current, { checkin: checkin, checkout: checkout })) {
          showDateError('Ese tipo de habitación ya tiene una estancia activa en esas fechas. Elige otro intervalo.');
          return;
        }
        var adjustment = stayChangeQuote(current, checkin, checkout);
        var reference = adjustment.delta === 0 ? null : randomCode(adjustment.delta > 0 ? 'CHG' : 'DEV');
        var changedAt = Date.now();
        var change = {
          previousCheckin: current.checkin, previousCheckout: current.checkout,
          checkin: checkin, checkout: checkout,
          oldNights: current.nights, newNights: adjustment.nights,
          previousTotal: current.total, total: adjustment.total, delta: adjustment.delta,
          reference: reference, createdAt: changedAt
        };
        var status = adjustment.delta === 0 ? 'completed' : requestedOutcome;
        if (status === 'pending') {
          current.stayAdjustment = change;
          current.updatedAt = changedAt;
        } else {
          finishStayAdjustment(current, change, status);
        }
        if (!writeStore(fresh)) {
          showDateError('No se pudo guardar el cambio en este navegador.');
          return;
        }
        if (status === 'pending') {
          state.deskDateNotice = null;
          renderAll();
          dom.deskHeading.focus({ preventScroll: true });
        } else {
          showStayAdjustmentResult(current, change, status);
        }
      });
    });
    updatePreview();
    editor.appendChild(form);
    dom.deskDetailBody.appendChild(editor);
  }

  function renderDeskDetails(op) {
    dom.deskDetails.hidden = !op;
    if (!op) return;
    var meta = STATUS_META[op.status];
    dom.deskHeading.textContent = op.roomName;
    clearEl(dom.deskDetailBody);

    var summary = createEl('dl', 'desk-detail-summary');
    appendSummaryItem(summary, 'Código', op.locator || op.previousLocator || op.id);
    appendSummaryItem(summary, 'Reserva', meta.label);
    appendSummaryItem(summary, 'Llegada y salida', formatDateShort(op.checkin) + ' – ' + formatDateShort(op.checkout));
    appendSummaryItem(summary, 'Pago', meta.payment);
    appendSummaryItem(summary, 'Total', formatPEN(op.total));
    dom.deskDetailBody.appendChild(summary);
    if (op.status === 'aprobado') {
      if (state.deskDateNotice && state.deskDateNotice.id === op.id) {
        var notice = createEl('p', 'desk-date-saved', state.deskDateNotice.text);
        notice.setAttribute('role', 'status');
        dom.deskDetailBody.appendChild(notice);
      }
      if (op.stayAdjustment) renderPendingStayAdjustment(op);
      else addDeskDateEditor(op);
    }
    renderStayChangeHistory(op);

    if (DESK_FILTERS.refund.includes(op.status) || DESK_FILTERS.refunded.includes(op.status)) {
      var refund = createEl('div', 'desk-refund');
      refund.appendChild(createEl('span', '',
        op.refundRef || DESK_FILTERS.refunded.includes(op.status) ? 'Devolución registrada' : 'Importe por devolver'));
      refund.appendChild(createEl('strong', '', formatPEN(op.total)));
      if (op.refundRef) refund.appendChild(createEl('small', '', 'Referencia ' + op.refundRef));
      dom.deskDetailBody.appendChild(refund);
    }

    if ((op.status === 'aprobado' && !op.stayAdjustment) || DESK_FILTERS.refund.includes(op.status)) {
      addDeskReview(op, op.status !== 'aprobado');
    } else if (op.status === 'pendiente') {
      var actions = createEl('div', 'action-row');
      actions.appendChild(deskButton('Confirmar pago simulado', 'btn-primary', function () {
        resolvePendingOperation(op.id, 'aprobado');
        dom.deskHeading.focus();
      }));
      actions.appendChild(deskButton('Rechazar pago simulado', 'btn-secondary', function () {
        resolvePendingOperation(op.id, 'rechazado');
        dom.deskHeading.focus();
      }));
      dom.deskDetailBody.appendChild(actions);
    }
  }

  function stayRefundCount(op) {
    return (op.stayChanges || []).filter(function (change) { return change.delta < 0 && change.status !== 'failed'; }).length;
  }

  function renderReception(store) {
    var ops = store.operations;
    var queue = ops.filter(function (op) {
      return DESK_FILTERS.refund.includes(op.status) || (op.stayAdjustment && op.stayAdjustment.delta < 0);
    });
    var sum = queue.reduce(function (total, op) {
      return total + (op.stayAdjustment ? Math.abs(op.stayAdjustment.delta) : op.total);
    }, 0);
    clearEl(dom.receptionCounts);
    appendSummaryItem(dom.receptionCounts, 'Confirmadas', String(ops.filter(function (op) {
      return DESK_FILTERS.confirmed.includes(op.status);
    }).length));
    appendSummaryItem(dom.receptionCounts, 'Pagos en verificación', String(ops.filter(function (op) {
      return DESK_FILTERS.pending.includes(op.status) || (op.stayAdjustment && op.stayAdjustment.delta > 0);
    }).length));
    appendSummaryItem(dom.receptionCounts, 'Por devolver', queue.length + ' · ' + formatPEN(sum));
    appendSummaryItem(dom.receptionCounts, 'Devoluciones registradas', String(ops.reduce(function (count, op) {
      return count + Number(DESK_FILTERS.refunded.includes(op.status)) + stayRefundCount(op);
    }, 0)));

    var search = dom.deskSearch.value.trim().toLowerCase();
    var filter = DESK_FILTERS[dom.deskFilter.value];
    var visible = ops.filter(function (op) {
      var matchesRefund = dom.deskFilter.value === 'refunded' && stayRefundCount(op) > 0;
      var matchesPending = op.stayAdjustment && (dom.deskFilter.value === 'pending' && op.stayAdjustment.delta > 0 ||
        dom.deskFilter.value === 'refund' && op.stayAdjustment.delta < 0);
      return (!filter || filter.includes(op.status) || matchesRefund || matchesPending) &&
        [op.roomName, op.id, op.locator, op.previousLocator, op.refundRef].concat((op.stayChanges || []).map(function (change) { return change.reference; })).join(' ').toLowerCase().includes(search);
    });
    renderDeskDetails(ops.find(function (op) { return op.id === state.deskId; }));
    clearEl(dom.receptionList);
    if (visible.length === 0) {
      dom.receptionList.appendChild(createEl('p', 'desk-empty', ops.length
        ? 'No encontramos reservas con esos filtros.'
        : 'Sin operaciones registradas todavía. Completa una reserva de prueba para verla aquí.'));
      return;
    }

    visible.forEach(function (op) {
      var meta = STATUS_META[op.status];
      var selected = op.id === state.deskId;
      var item = createEl('article', 'reception-item' + (selected ? ' is-current' : ''));
      var info = createEl('div', 'reception-info');
      var top = createEl('div', 'reception-top');
      top.appendChild(createEl('span', 'code-tag', op.locator || op.previousLocator || op.id));
      top.appendChild(createEl('span', 'badge ' + meta.badge, meta.label));
      info.appendChild(top);
      info.appendChild(createEl('h3', '', op.roomName));
      info.appendChild(createEl('p', '', formatDateShort(op.checkin) + ' – ' + formatDateShort(op.checkout)));
      info.appendChild(createEl('p', 'muted', op.stayAdjustment
        ? (op.stayAdjustment.delta > 0 ? 'Cobro adicional pendiente' : 'Devolución parcial pendiente')
        : meta.payment + (op.locator ? ' · ' + op.id : '')));
      item.appendChild(info);

      var actions = createEl('div', 'desk-row-actions');
      actions.appendChild(createEl('strong', '', formatPEN(op.total)));
      actions.appendChild(deskButton('Gestionar', 'btn-secondary btn-sm', function () { openDeskOperation(op.id); }));
      item.appendChild(actions);
      dom.receptionList.appendChild(item);
    });
  }

  function renderAll() {
    var store = readStore();
    document.getElementById('hotel-rooms').hidden = Boolean(state.activeSearch || state.currentOpId);
    renderResults();
    renderReview();
    renderOperation(store);
    renderReception(store);
  }

  function syncFromExternalChange() {
    var store = readStore();
    var hashOp = getHashOpId();
    var operation = hashOp && store.operations.find(function (op) { return op.id === hashOp; });
    var quote = state.activeQuote;
    if (quote && ((!operation && !readDraft(quote.quoteId)) ||
        (operation && operation.status !== 'rechazado'))) {
      stopTimer();
      state.activeQuote = null;
      state.currentOpId = operation ? operation.id : null;
      if (!operation) setHashOpId(null);
    } else if (!quote && state.currentOpId && !operation) {
      state.currentOpId = null;
      state.recoveryMessage = '';
      setHashOpId(null);
    }
    renderAll();
    flashSync('Sincronizado entre pestañas');
  }

  function changeAfterPayment(action, deskId) {
    var id = deskId || state.currentOpId;
    withBookingLock(function () {
      mutateStore(function (store) {
        var op = store.operations.find(function (item) { return item.id === id; });
        if (!op) return;
        if (action === 'cancel' && op.status === 'aprobado' && !op.stayAdjustment) {
          var refundable = Date.now() <= cancellationDeadline(op.checkin);
          op.status = refundable ? 'cancelada' : 'cancelada_sin_reembolso';
          op.previousLocator = op.locator;
          op.locator = null;
          op.note = refundable
            ? 'Reserva de prueba cancelada. Cupo liberado y devolución simulada pendiente.'
            : 'Reserva de prueba cancelada. Cupo liberado. El plazo de devolución terminó.';
        } else if (action === 'refund' && (op.status === 'tardio' || op.status === 'cancelada')) {
          op.status = op.status === 'tardio' ? 'devuelta' : 'cancelada_devuelta';
          op.refundRef = randomCode('DEV');
          op.note = 'La devolución simulada quedó registrada.';
        } else return;
        op.updatedAt = Date.now();
      });
      renderAll();
      if (deskId) dom.deskHeading.focus({ preventScroll: true });
    });
  }

  function roomPhoto(room) {
    var image = createEl('img', 'room-photo');
    image.src = room.photo;
    image.alt = room.photoAlt;
    image.loading = 'lazy';
    return image;
  }

  function renderDiscoveryRooms() {
    var gallery = document.getElementById('discovery-rooms');
    ROOMS.forEach(function (room) {
      var card = createEl('article', 'discovery-room');
      var copy = createEl('div', 'discovery-copy');
      var button = createEl('button', 'btn-secondary', 'Consultar ' + room.name);
      button.type = 'button';
      button.addEventListener('click', function () {
        if (!runSearch()) {
          dom.checkin.focus();
          return;
        }
        var result = document.getElementById('result-' + room.id);
        var target = result && result.querySelector('button:not(:disabled)') ||
          document.getElementById('results-heading');
        target.focus();
        target.scrollIntoView({ block: 'center' });
      });
      copy.appendChild(createEl('h3', '', room.name));
      copy.appendChild(createEl('p', '', room.description));
      copy.appendChild(createEl('p', 'nightly', 'Desde ' + formatPEN(room.nightlyRate) + ' por noche'));
      copy.appendChild(button);
      card.appendChild(roomPhoto(room));
      card.appendChild(copy);
      gallery.appendChild(card);
    });
  }

  async function copyRecoveryLink() {
    if (!state.currentOpId) return;
    var link = new URL(window.location.href);
    link.hash = 'op=' + state.currentOpId;
    try {
      await navigator.clipboard.writeText(link.href);
      dom.recoveryCopyStatus.textContent = 'Enlace copiado para este navegador.';
    } catch (error) {
      dom.recoveryFallback.hidden = false;
      dom.recoveryUrl.value = link.href;
      dom.recoveryUrl.focus();
      dom.recoveryUrl.select();
      dom.recoveryCopyStatus.textContent = 'El enlace está seleccionado. Puedes copiarlo.';
    }
  }

  function bindEvents() {
    dom.deskSearch.addEventListener('input', function () { renderReception(readStore()); });
    dom.deskFilter.addEventListener('change', function () { renderReception(readStore()); });
    document.getElementById('desk-close').addEventListener('click', function () {
      state.deskId = null;
      renderReception(readStore());
      document.getElementById('desk-list-heading').focus();
    });
    document.getElementById('btn-copy-recovery').addEventListener('click', copyRecoveryLink);
    document.getElementById('btn-save-stay').addEventListener('click', saveStayConfirmation);
    document.getElementById('hero-reserve').addEventListener('click', focusBookingDates);
    document.getElementById('btn-edit-dates').addEventListener('click', focusBookingDates);
    document.getElementById('browse-rooms').addEventListener('click', function () {
      document.getElementById('hotel-rooms').hidden = false;
      document.getElementById('gallery-heading').focus();
    });
    document.getElementById('skip-to-main').addEventListener('click', function (event) {
      event.preventDefault();
      document.getElementById('main-content').focus();
    });
    dom.searchForm.addEventListener('submit', function (event) {
      if (runSearch(event)) document.getElementById('results-heading').focus();
    });

    dom.checkin.addEventListener('change', function () {
      var cin = parseDateISO(dom.checkin.value);
      var cout = parseDateISO(dom.checkout.value);
      if (cin) {
        var nextDay = new Date(cin.getFullYear(), cin.getMonth(), cin.getDate() + 1);
        dom.checkout.min = formatDateISO(nextDay);
        if (!cout || cout <= cin) {
          dom.checkout.value = formatDateISO(nextDay);
        }
      }
    });

    dom.btnSimPrice.addEventListener('click', simulatePriceChange);
    dom.btnAcceptPrice.addEventListener('click', acceptPriceChange);
    dom.btnSimExpire.addEventListener('click', expireActiveQuote);
    dom.btnSimSellout.addEventListener('click', function () {
      if (!state.activeQuote) return;
      state.activeQuote.soldOut = true;
      saveDraft(state.activeQuote);
      renderReview();
    });
    dom.btnCancelOperation.addEventListener('click', function () { changeAfterPayment('cancel'); });
    dom.btnRefundOperation.addEventListener('click', function () { changeAfterPayment('refund'); });
    dom.btnRefreshAvail.addEventListener('click', function () {
      runSearch();
    });

    dom.gatewayForm.addEventListener('submit', handlePaymentSubmit);

    dom.btnResolveApprove.addEventListener('click', function () {
      if (state.currentOpId) resolvePendingOperation(state.currentOpId, 'aprobado');
    });

    dom.btnResolveReject.addEventListener('click', function () {
      if (state.currentOpId) resolvePendingOperation(state.currentOpId, 'rechazado');
    });

    dom.btnRetryRejected.addEventListener('click', retryRejectedOperation);

    dom.btnNewSearch.addEventListener('click', function () {
      state.currentOpId = null;
      state.activeSearch = null;
      state.recoveryMessage = '';
      setHashOpId(null);
      renderAll();
      document.getElementById('gallery-heading').focus();
    });

    dom.btnResetDemo.addEventListener('click', function () { withBookingLock(resetDemo); });

    window.addEventListener('hashchange', function () {
      var opId = getHashOpId();
      if (opId) {
        openOperationById(opId, true);
      } else {
        state.currentOpId = null;
        state.recoveryMessage = '';
        renderAll();
      }
    });

    window.addEventListener('storage', function (ev) {
      if (ev.key === STORAGE_KEY || ev.key === null ||
          (state.activeQuote && !ev.newValue && ev.key === DRAFT_PREFIX + state.activeQuote.quoteId)) {
        syncFromExternalChange();
      }
    });

    window.addEventListener('focus', syncFromExternalChange);

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        syncFromExternalChange();
      }
    });
  }

  function init() {
    var directReception = new URLSearchParams(window.location.search).get('vista') === 'recepcion';
    if (directReception) {
      document.body.classList.add('reception-direct');
      document.title = 'Recepción · Casa Serena';
      document.getElementById('reception-direct-cover').hidden = false;
      document.getElementById('back-to-reservations').hidden = false;
      dom.receptionPanel.open = true;
    }
    setDefaultDates();
    bindEvents();
    renderDiscoveryRooms();

    var initialHashOp = getHashOpId();
    if (initialHashOp) {
      openOperationById(initialHashOp, true);
    } else {
      renderAll();
    }
  }

  init();
})();
