import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ComiteOtorgamientoService } from 'app/comite-otorgamiento/comite-otorgamiento.service';
import { comiteSessionId } from '../../../pending-item.logic';

@Component({
  selector: 'mifosx-comite-session-reference-block',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    TranslateModule
  ],
  templateUrl: './comite-session-reference-block.component.html',
  styleUrls: ['./comite-session-reference-block.component.scss']
})
export class ComiteSessionReferenceBlockComponent implements OnChanges {
  @Input() step: any;

  sessionId: number | null = null;
  session: any = null;
  loading = false;
  error: string | null = null;

  constructor(private comiteService: ComiteOtorgamientoService) {}

  ngOnChanges(): void {
    const sessionId = comiteSessionId(this.step);
    if (sessionId === this.sessionId && (this.session || this.loading || this.error)) {
      return;
    }
    this.sessionId = sessionId;
    this.session = null;
    this.error = null;
    if (sessionId == null) {
      this.loading = false;
      return;
    }
    this.loading = true;
    this.comiteService.getSession(sessionId).subscribe({
      next: (session) => {
        this.session = session;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = 'labels.pendientes.noSessionLinked';
      }
    });
  }

  get title(): string {
    const name = typeof this.session?.name === 'string' ? this.session.name.trim() : '';
    return name || 'Comité de otorgamiento';
  }

  get sessionDate(): string | null {
    return this.session?.sesionStartDate || this.session?.createdAt || null;
  }
}
