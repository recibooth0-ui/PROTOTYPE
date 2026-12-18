# MXW01 portable printer integration

## Settings

Open **Settings > Print** and choose **Portable printer (MXW01 BLE)** under **Printer mode**. Select **Connect / Switch device**, pick MXW01, then finish a booth session with a test image. Choose **Normal printer (Windows)** to restore the existing Windows printer/service behavior.

For portable printing, **Print quality** offers **Graphics · faster** (dithered 1-bit black/white raster) and **HD · grayscale, slower** (V5X grayscale mode with 8-bit gray raster). The choice is saved locally.

**Print darkness** offers **Light**, **Normal**, and **Dark**. Normal matches the APK's default high-head density. The choices are saved locally and adjust the printer's A2 density command; if a print is too pale, try Dark on a short sample first.

The same portable section has **Paper type**: **Gapless continuous paper** and **Label paper with gaps**. The paper choice is saved separately from print quality.

The Event gallery follows the selected printer mode. With **Portable printer**, it sends the saved final strip directly over BLE, skips both the app preview and system print dialog, and locks the job to **one copy**. With **Normal printer**, the existing Windows print flow and multi-copy controls remain available.

## Protocol basis

The driver uses the community V5X/MXW01 family references:

- OpenTLP hardware page: https://opentlp.github.io/table-of-hardware/catprinter-v5x.html
- Fun Print reverse-engineered driver (MIT): https://github.com/eraldonio/funprint
- TiMini-Print V5X implementation (Apache-2.0): https://github.com/Dejniel/TiMini-Print

### Fun Print APK findings

The supplied APK contains a bundled V5X print module. Its direct mode mapping is:

- Graphics/dot: A9 suffix "30 00 00 00".
- HD/grayscale: A9 suffix "30 02 00 00".
- Label paper: A9 suffix "30 01 00 00"; the APK's V5X command builder prioritizes label mode on MXW01. The special combined gray-label mode "30 03 00 00" is selected only for other named printer models.
- The APK forwards its grayscale flag with the raster data to the BLE print routine.
- Its V5X density table defaults the high-head grayscale value to decimal 85 ("0x55"), and the dot/graphics default to decimal 93 ("0x5D").
- The APK's high-head V5X density presets include HD values 75/85/98 and Graphics values 90/93/98. The new darkness selector maps Light/Normal/Dark to those three values per mode.

Those A9 modes and density defaults are now reflected in this driver. The APK's image bytes are passed through its bundled BLE/native print path; the exact pixel conversion is not directly visible in the inspected bundled module. This driver uses 8-bit grayscale samples for HD, matching the GRAY8 representation in the independent TiMini V5X source. On MXW01, label mode takes precedence in the A9 command while the selected HD raster remains grayscale, following the APK's flag behavior. The exact gray curve and firmware timing still need a physical-printer check.

The referenced family describes AE30 service, AE01 control, AE02 notify, AE03 raster, 384-dot rows (48 bytes), LSB-first black pixels, A2 density, A9 page start, and AD finalization. The implementation uses a community-documented V5X B3 HMAC response and paced rows. For HD, each 384-byte GRAY8 row is sent as eight 48-byte writes with a small gap between writes, then the row pace is applied. It also recognizes the documented V5X pause/resume notification markers and stops sending raster chunks while the printer reports a full buffer. MXW01 firmware replies can be compact and may not use the generic CRC/FF reply envelope.

No source application or APK code was copied into this integration. The driver implements only the focused print path. The printer's exact firmware revision and response behavior have not been verified on the owner's unit. The APK's exact grayscale raster conversion is performed by its bundled native print path and is not visible in the inspected JavaScript; this integration uses the community-documented GRAY8 format, but the tonal curve and density still need a print comparison on this unit.

## Manual hardware checklist

1. Build and launch the updated Electron app; the previous installed build will not contain these source changes.
2. Charge and power on the printer. Close Fun Print fully on the phone so it does not keep the BLE connection.
3. In ReciBooth **Settings > Print**, choose **Portable printer (MXW01 BLE)**.
4. Press **Connect / Switch device**, select the nearby **MXW01**, and confirm the status changes to connected.
5. Finish a short booth session and check that a single monochrome print appears without a Windows print dialog.
6. Confirm the full image and bottom of the page print. Try a photo with light and dark regions to inspect Floyd–Steinberg dithering.
7. Select **HD · grayscale, slower** and **Gapless continuous paper**, then print the same photo. If it is still too pale, try **Dark** and compare. Confirm the text/photo detail and check for missing bands. The booth now honors the documented printer buffer pause/resume markers during transfer; confirm on this firmware.
8. Select **Label paper with gaps**, print, and confirm the printer advances across the label gap correctly. Then return to **Gapless continuous paper** and confirm continuous feed behavior.
9. Repeat the label paper print in HD mode and compare it with the APK behavior on the same paper.
10. Repeat with paper removed or the printer switched off. Confirm the booth reports an error and does not open a Windows print dialog.
11. For an uncertain result/timeout, inspect the output before attempting another print; the app deliberately blocks automatic retry after the printer has accepted a job.
12. Choose **Normal printer (Windows)** and confirm the existing normal printer path is restored.
13. Open **Event gallery**, select a finished session, and print with **Portable printer** selected. Confirm there is no print dialog, the copy control is locked to one, and exactly one strip prints.
14. Switch to **Normal printer (Windows)**, open the same session, set two copies, and confirm the Windows print dialog and two-copy behavior remain available.

## Platform notes and limits

The booth is a Windows Electron app using Chromium Web Bluetooth. Electron's enable-web-bluetooth switch and the app's Bluetooth permission handler are required; the active Windows Bluetooth adapter must support BLE. Windows Settings pairing is not required for BLE discovery. The printer must be selected again after restarting the app because browser GATT handles do not persist.

This path is local BLE only; it does not upload the image. Graphics and HD use V5X dot mode (BW1) and gray mode (GRAY8) respectively, as described in the community V5X implementation. Raster writes use the community-reported 48-byte maximum and paced rows. The browser does not expose a direct MTU control, so the 48-byte write behavior must be confirmed on the target Windows adapter/Electron build. Paper sensing, exact printed margins, firmware-specific status/error codes, HD appearance/speed, and completion notifications also need physical-device validation.
