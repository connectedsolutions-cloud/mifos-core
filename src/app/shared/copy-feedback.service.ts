import { Injectable } from '@angular/core';
import { Clipboard } from '@angular/cdk/clipboard';
import { TranslateService } from '@ngx-translate/core';
import { AlertService } from 'app/core/alert/alert.service';

/**
 * Copies text and confirms it with the application snackbar.
 * `notice` is the short text shown in the snackbar when the clipboard value is long.
 */
@Injectable({
  providedIn: 'root'
})
export class CopyFeedbackService {
  constructor(
    private clipboard: Clipboard,
    private alertService: AlertService,
    private translateService: TranslateService
  ) {}

  copy(value: string, options?: { labelKey?: string; notice?: string }): boolean {
    const text = value == null ? '' : String(value);
    if (!text || !this.clipboard.copy(text)) {
      return false;
    }
    const shown = options?.notice || text;
    const message = options?.labelKey
      ? this.translateService.instant('labels.text.Labeled value copied', {
          label: this.translateService.instant(options.labelKey),
          value: shown
        })
      : this.translateService.instant('labels.text.Value copied', { value: shown });
    this.alertService.alert({ type: 'Clipboard', message });
    return true;
  }
}
