/**
 * CampusPrint - Place Order & Live Price Calculator (js/place-order.js)
 * Enforces business rules:
 * - Printing Cost = Shop Rate × Pages × Copies
 * - Total Payable = Printing Cost + Services + Delivery Charge - Discount
 * - Only uses selected shop's individual rates
 * - Self pickup = ৳0
 * - Home delivery charge based on selected shop's delivery_areas
 */

(function () {
  'use strict';

  let currentShop = null;
  let selectedPdfFileName = "My_Uploaded_Document.pdf";

  function getQueryShopId() {
    const params = new URLSearchParams(window.location.search);
    return parseInt(params.get('shop_id'), 10) || 1;
  }

  let shopsList = [];

  // Populate Shop Selection Dropdown from live MySQL API
  async function populateShopsDropdown() {
    const select = document.getElementById('selectedShopSelect');
    if (!select) return;

    try {
      const { ok, payload } = await CampusPrint.apiFetch('shops/list.php', { method: 'GET' });
      if (ok && payload.success && Array.isArray(payload.data) && payload.data.length > 0) {
        shopsList = payload.data;
      }
    } catch (e) {}

    if (shopsList.length === 0 && typeof window.CP_SHOPS !== 'undefined') {
      shopsList = window.CP_SHOPS;
    }

    const targetShopId = getQueryShopId();

    select.innerHTML = shopsList.map(shop => 
      `<option value="${shop.id}" ${shop.id === targetShopId ? 'selected' : ''}>${shop.name} (${shop.address})</option>`
    ).join('');

    onShopChange();
  }

  // When selected shop changes
  window.onShopChange = function () {
    const select = document.getElementById('selectedShopSelect');
    if (!select) return;

    const shopId = parseInt(select.value, 10);
    const shops = shopsList.length > 0 ? shopsList : ((typeof window.CP_SHOPS !== 'undefined') ? window.CP_SHOPS : []);
    currentShop = shops.find(s => s.id === shopId) || shops[0];

    // Update shop name in summary
    const summaryNameEl = document.getElementById('summaryShopName');
    if (summaryNameEl && currentShop) {
      summaryNameEl.textContent = currentShop.name;
    }

    // Populate Delivery Areas for this shop
    populateDeliveryAreasForShop(currentShop);

    // Recalculate price with new shop rates
    calculateLivePrice();
  };

  // Populate delivery areas specific to this shop
  function populateDeliveryAreasForShop(shop) {
    const areaSelect = document.getElementById('deliveryAreaSelect');
    if (!areaSelect || !shop) return;

    const locations = (typeof window.CP_LOCATIONS !== 'undefined') ? window.CP_LOCATIONS : [];

    if (!shop.delivery_areas || shop.delivery_areas.length === 0) {
      areaSelect.innerHTML = `<option value="">This shop only offers Self-Pickup</option>`;
      return;
    }

    areaSelect.innerHTML = shop.delivery_areas.map(da => {
      const loc = locations.find(l => l.id === da.location_id);
      const name = loc ? loc.name : `Area #${da.location_id}`;
      return `<option value="${da.location_id}" data-charge="${da.charge}">${name} (+৳${da.charge})</option>`;
    }).join('');

    updateDeliveryChargeHint();
  }

  function updateDeliveryChargeHint() {
    const areaSelect = document.getElementById('deliveryAreaSelect');
    const hint = document.getElementById('deliveryChargeHint');
    if (!areaSelect || !hint) return;

    const selectedOption = areaSelect.options[areaSelect.selectedIndex];
    if (selectedOption && selectedOption.dataset.charge) {
      hint.textContent = `Delivery charge for this area: ৳${selectedOption.dataset.charge}`;
    } else {
      hint.textContent = '';
    }
  }

  // Delivery radio toggle
  window.onDeliveryTypeChange = function () {
    const isHome = document.getElementById('delivHome').checked;
    const homeGroup = document.getElementById('homeDeliveryAreaGroup');
    if (homeGroup) {
      homeGroup.style.display = isHome ? 'block' : 'none';
    }
    calculateLivePrice();
  };

  // File upload change
  window.onFileSelected = function (input) {
    if (input.files && input.files[0]) {
      selectedPdfFileName = input.files[0].name;
      document.getElementById('pdfStatusText').innerHTML = `Selected: <strong>${selectedPdfFileName}</strong>`;
    }
  };

  const COUPON_RULES = {
    CAMPUSSTART: { pct: 5, min: 150 },
    DIUEXAM10: { pct: 10, min: 100 },
    THESIS2026: { pct: 15, min: 300 }
  };
  let appliedCoupon = null;

  window.applyCouponCode = function () {
    const input = document.getElementById('couponCodeInput');
    const msgEl = document.getElementById('couponStatusMsg');
    if (!input || !msgEl) return;

    const code = input.value.trim().toUpperCase();
    if (!code) {
      appliedCoupon = null;
      msgEl.style.color = '#DC2626';
      msgEl.textContent = 'Please enter a coupon code.';
      calculateLivePrice();
      return;
    }

    const rule = COUPON_RULES[code];
    if (!rule) {
      appliedCoupon = null;
      msgEl.style.color = '#DC2626';
      msgEl.textContent = `❌ Invalid coupon "${code}". Try CAMPUSSTART or DIUEXAM10.`;
      calculateLivePrice();
      return;
    }

    appliedCoupon = { code, pct: rule.pct, min: rule.min };
    calculateLivePrice();
  };

  // LIVE PRICE CALCULATOR CORE FORMULA
  window.calculateLivePrice = function () {
    if (!currentShop) return;

    const printType = document.getElementById('printType').value; // bw | color
    const paperSize = document.getElementById('paperSize').value; // A4 | A3
    const printSide = document.querySelector('input[name="print_side"]:checked').value; // single | double
    const pages = Math.max(1, parseInt(document.getElementById('pageCount').value, 10) || 1);
    const copies = Math.max(1, parseInt(document.getElementById('copyCount').value, 10) || 1);
    const binding = document.getElementById('bindingOption').value; // none | spiral | tape | hardcover
    const lamination = document.getElementById('laminationOption').value; // none | lamination_a4 | lamination_a3
    const isHomeDelivery = document.getElementById('delivHome').checked;

    // 1. Determine Per-Page Rate from selected shop
    let rateKey = `${printType}_${paperSize.toLowerCase()}_${printSide}`;
    // If A3 double is requested but only single exists in model, default to 2x single
    let perPageRate = currentShop.pricing[rateKey];
    if (!perPageRate) {
      if (paperSize === 'A3') {
        perPageRate = (currentShop.pricing[`${printType}_a3_single`] || 5.0) * (printSide === 'double' ? 1.8 : 1.0);
      } else {
        perPageRate = currentShop.pricing.bw_a4_single;
      }
    }

    // 2. Printing Cost = Rate × Pages × Copies
    const printingCost = perPageRate * pages * copies;

    // 3. Binding Cost
    let bindingCost = 0;
    let bindingLabel = '';
    if (binding === 'spiral') {
      bindingCost = (currentShop.pricing.binding_spiral || 25) * copies;
      bindingLabel = `Spiral Binding (${copies} copies)`;
    } else if (binding === 'tape') {
      bindingCost = (currentShop.pricing.binding_tape || 15) * copies;
      bindingLabel = `Tape Binding (${copies} copies)`;
    } else if (binding === 'hardcover') {
      bindingCost = (currentShop.pricing.binding_hardcover || 120) * copies;
      bindingLabel = `Hardcover Thesis Book (${copies} copies)`;
    }

    // 4. Lamination Cost
    let laminationCost = 0;
    let laminationLabel = '';
    if (lamination === 'lamination_a4') {
      laminationCost = (currentShop.pricing.lamination_a4 || 10) * copies;
      laminationLabel = `A4 Lamination (${copies} cover sheets)`;
    } else if (lamination === 'lamination_a3') {
      laminationCost = (currentShop.pricing.lamination_a3 || 20) * copies;
      laminationLabel = `A3 Lamination (${copies} sheets)`;
    }

    // 5. Delivery Charge
    let deliveryCharge = 0;
    let deliveryLabel = 'Self Pickup (At Shop)';
    if (isHomeDelivery) {
      const areaSelect = document.getElementById('deliveryAreaSelect');
      const selectedOpt = areaSelect ? areaSelect.options[areaSelect.selectedIndex] : null;
      if (selectedOpt && selectedOpt.dataset.charge) {
        deliveryCharge = parseFloat(selectedOpt.dataset.charge) || 0;
        deliveryLabel = `Home Delivery (${selectedOpt.text.split('(')[0].trim()})`;
      } else {
        deliveryCharge = 20;
        deliveryLabel = 'Home Delivery';
      }
      updateDeliveryChargeHint();
    }

    // 6. Coupon Discount
    const subtotal = printingCost + bindingCost + laminationCost + deliveryCharge;
    let discount = 0;
    const discountLine = document.getElementById('summaryDiscountLine');
    const discountLabel = document.getElementById('summaryDiscountLabel');
    const discountAmtEl = document.getElementById('summaryDiscountAmount');
    const couponMsgEl = document.getElementById('couponStatusMsg');

    if (appliedCoupon) {
      if (subtotal >= appliedCoupon.min) {
        discount = Math.round(subtotal * (appliedCoupon.pct / 100) * 100) / 100;
        if (discountLine && discountLabel && discountAmtEl) {
          discountLabel.textContent = `Coupon (${appliedCoupon.code} • ${appliedCoupon.pct}% OFF)`;
          discountAmtEl.textContent = `−৳${discount.toFixed(2)}`;
          discountLine.style.display = 'flex';
        }
        if (couponMsgEl) {
          couponMsgEl.style.color = '#059669';
          couponMsgEl.textContent = `✅ Coupon "${appliedCoupon.code}" applied! You save ৳${discount.toFixed(2)}.`;
        }
      } else {
        if (discountLine) discountLine.style.display = 'none';
        if (couponMsgEl) {
          couponMsgEl.style.color = '#D97706';
          couponMsgEl.textContent = `⚠️ "${appliedCoupon.code}" requires a minimum order of ৳${appliedCoupon.min}.`;
        }
      }
    } else if (discountLine) {
      discountLine.style.display = 'none';
    }

    // 7. Final Total Payable
    const totalPayable = Math.max(0, subtotal - discount);

    // 8. Update UI summary
    const typeLabel = printType === 'bw' ? 'B&W' : 'Color';
    const sideLabel = printSide === 'single' ? 'Single' : 'Double';
    document.getElementById('summaryPrintingDesc').textContent = `${typeLabel} ${paperSize} ${sideLabel} (${pages} pgs × ${copies} set${copies > 1 ? 's' : ''})`;
    document.getElementById('summaryPrintingCost').textContent = `৳${printingCost.toFixed(2)}`;

    // Binding line
    const bindingLine = document.getElementById('summaryBindingLine');
    if (bindingCost > 0) {
      document.getElementById('summaryBindingDesc').textContent = bindingLabel;
      document.getElementById('summaryBindingCost').textContent = `৳${bindingCost.toFixed(2)}`;
      bindingLine.style.display = 'flex';
    } else {
      bindingLine.style.display = 'none';
    }

    // Lamination line
    const laminationLine = document.getElementById('summaryLaminationLine');
    if (laminationCost > 0) {
      document.getElementById('summaryLaminationDesc').textContent = laminationLabel;
      document.getElementById('summaryLaminationCost').textContent = `৳${laminationCost.toFixed(2)}`;
      laminationLine.style.display = 'flex';
    } else {
      laminationLine.style.display = 'none';
    }

    // Delivery line
    document.getElementById('summaryDeliveryDesc').textContent = deliveryLabel;
    document.getElementById('summaryDeliveryCost').textContent = `৳${deliveryCharge.toFixed(2)}`;

    // Total line
    document.getElementById('summaryTotalPayable').textContent = `৳${totalPayable.toFixed(2)}`;

    // Forecast loyalty points
    const pointsRate = currentShop.loyalty_rate_per_10tk || 1.0;
    const estimatedPoints = Math.floor((totalPayable / 10) * pointsRate);
    document.getElementById('forecastPoints').textContent = `${estimatedPoints} points`;
  };

  // Check Student Authentication via live PHP session
  async function checkStudentAuth() {
    const session = await CampusPrint.auth.fetchSession(true);

    if (!session || session.role !== 'customer') {
      const shopId = getQueryShopId();
      alert("🔒 Student Login Required!\n\nYou must be signed in with a student account to upload files and place printing orders.\n\nRedirecting you to the student login page...");
      window.location.href = `login.html?redirect=place-order.html&shop_id=${shopId}`;
      return null;
    }

    const phoneInput = document.getElementById('customerPhone');
    if (phoneInput && session.phone) {
      phoneInput.value = session.phone;
    }
    const addrInput = document.getElementById('deliveryAddress');
    if (addrInput && session.delivery_address) {
      addrInput.value = session.delivery_address;
    }
    return session;
  }

  // Handle Order Submit -> POST to api/orders/create.php
  window.handlePlaceOrder = async function (e) {
    e.preventDefault();

    const session = CampusPrint.auth.getSession() || await CampusPrint.auth.fetchSession();
    if (!session || session.role !== 'customer') {
      alert("🔒 Please log in as a student to place an order.");
      const shopId = currentShop ? currentShop.id : 1;
      window.location.href = `login.html?redirect=place-order.html&shop_id=${shopId}`;
      return;
    }

    if (!currentShop) {
      alert("Please select a shop first.");
      return;
    }

    const form = e.target;
    const formData = new FormData(form);
    const isHome = document.getElementById('delivHome').checked;
    if (!isHome) {
      formData.set('delivery_area_id', '');
      formData.set('delivery_address', `Pickup at ${currentShop.name}`);
    }
    if (appliedCoupon) {
      formData.set('coupon_code', appliedCoupon.code);
    }

    try {
      const { ok, payload } = await CampusPrint.apiFetch('orders/create.php', {
        method: 'POST',
        body: formData
      });

      if (!ok || !payload.success) {
        if (CampusPrint.toast) {
          CampusPrint.toast.error('Order Failed', payload.message || 'Failed to place order.');
        } else {
          alert(payload.message || 'Failed to place order.');
        }
        return;
      }

      const orderId = payload.data.order_id;
      const totalPayable = Number(payload.data.total_payable || 0).toFixed(2);
      const pointsRate = currentShop.loyalty_rate_per_10tk || 1.0;
      const pointsEarned = Math.floor((Number(totalPayable) / 10) * pointsRate);

      const modal = document.getElementById('orderSuccessModal');
      if (modal) {
        document.getElementById('modalShopName').textContent = currentShop.name;
        document.getElementById('modalOrderId').textContent = `#${orderId}`;
        document.getElementById('modalTotalPayable').textContent = `৳${totalPayable}`;
        document.getElementById('modalPointsEarned').textContent = `${pointsEarned} points`;
        document.getElementById('modalTrackBtn').href = `track-order.html?order_id=${encodeURIComponent(orderId)}`;
        modal.style.display = 'flex';
      } else {
        window.location.href = `track-order.html?order_id=${encodeURIComponent(orderId)}`;
      }
    } catch (err) {
      if (CampusPrint.toast) {
        CampusPrint.toast.error('Network Error', 'Could not place order.');
      } else {
        alert('Network error placing order.');
      }
    }
  };

  document.addEventListener('DOMContentLoaded', async function () {
    const session = await checkStudentAuth();
    if (!session) return;
    await populateShopsDropdown();
  });
})();
