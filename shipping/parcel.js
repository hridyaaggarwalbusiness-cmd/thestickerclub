// The shop ships one packed flyer per order. Weight is per parcel in grams.
export const flyer = Object.freeze({
  type: "Flyer",
  length: 20,
  width: 15,
  height: 1,
  grams: 50,
  mode: "Surface",
});
export const seller = "Stickiverse";

// Delhivery accepts a start time. The end of the window is a preference.
export const pickupWindow = Object.freeze({
  time: "10:00",
  label: "10 AM–2 PM IST",
});
