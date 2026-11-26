import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ReportReason } from '../../api/models/report-reason';

export interface ReportDialogResult {
  reason: ReportReason;
  details: string | null;
  alsoBlock: boolean;
}

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'FakeProfile', label: 'Fake profile or wrong details' },
  { value: 'Inappropriate', label: 'Inappropriate photos or text' },
  { value: 'Harassment', label: 'Harassment or abusive behaviour' },
  { value: 'AlreadyMarried', label: 'Already married' },
  { value: 'Scam', label: 'Asking for money or a scam' },
  { value: 'Other', label: 'Something else' },
];

/** Asks why a profile is being reported. Closes with a {@link ReportDialogResult}, or nothing when cancelled. */
@Component({
  selector: 'app-report-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>🚩 Report {{ name }}</h2>
    <form [formGroup]="form" (ngSubmit)="send()">
      <mat-dialog-content>
        <p class="muted small">Our team reviews every report. {{ name }} is not told who reported them.</p>
        <mat-form-field>
          <mat-label>Reason</mat-label>
          <mat-select formControlName="reason">
            @for (r of reasons; track r.value) {
              <mat-option [value]="r.value">{{ r.label }}</mat-option>
            }
          </mat-select>
          <mat-error>Choose a reason</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Details (optional)</mat-label>
          <textarea matInput formControlName="details" rows="3" maxlength="1000"></textarea>
        </mat-form-field>
        <mat-checkbox formControlName="alsoBlock">Also block {{ name }}</mat-checkbox>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit">Send report</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    mat-form-field { width: 100%; }
    mat-dialog-content { min-width: min(420px, 80vw); }
  `,
})
export class ReportDialog {
  protected readonly name = inject<{ name: string }>(MAT_DIALOG_DATA).name;
  private readonly ref = inject<MatDialogRef<ReportDialog, ReportDialogResult>>(MatDialogRef);
  protected readonly reasons = REASONS;
  protected readonly form = inject(FormBuilder).group({
    reason: [null as ReportReason | null, Validators.required],
    details: [''],
    alsoBlock: [true],
  });

  protected send(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.ref.close({ reason: v.reason!, details: v.details?.trim() || null, alsoBlock: !!v.alsoBlock });
  }
}
