import { Component, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterOutlet } from '@angular/router';
import { NgFor, NgIf } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { LoanBalloonsComponent } from '../balloons/loan-balloons.component';
import { RefinancingComponent } from '../refinancing/refinancing.component';
import { LoanNavigationGroup, findLoanNavigationGroup, loanNavigationGroups } from './loan-navigation.model';

@Component({
  selector: 'mifosx-loan-navigation',
  templateUrl: './loan-navigation.component.html',
  styleUrls: ['./loan-navigation.component.scss'],
  imports: [
    NgFor,
    NgIf,
    RouterLink,
    RouterOutlet,
    TranslateModule,
    LoanBalloonsComponent,
    RefinancingComponent
  ]
})
export class LoanNavigationComponent implements OnChanges {
  @Input() loanId: number;
  @Input() loan: any;
  @Input() datatables: any[] = [];
  @Output() applied = new EventEmitter<void>();
  groups: LoanNavigationGroup[] = [];
  readonly route = inject(ActivatedRoute);

  ngOnChanges(): void {
    this.groups = loanNavigationGroups(this.loan, this.datatables);
  }

  get path(): string {
    let child = this.route.snapshot.firstChild;
    const parts: string[] = [];
    while (child) {
      parts.push(...child.url.map((segment) => segment.path));
      child = child.firstChild;
    }
    return parts.join('/');
  }

  get activeGroup(): LoanNavigationGroup | undefined {
    return findLoanNavigationGroup(this.groups, this.path);
  }

  isActive(path: string): boolean {
    return this.path === path || this.path.startsWith(path + '/');
  }

  /** The active top-level link preserves its current subsection, including deep links. */
  groupPath(group: LoanNavigationGroup): string {
    return this.activeGroup?.id === group.id ? this.path : group.sections[0].path;
  }
}
