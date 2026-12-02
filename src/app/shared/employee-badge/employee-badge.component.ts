import { Component, ElementRef, HostListener, Input } from '@angular/core';
import { employeeBadgeColor, employeeBadgeTextColor, employeeFullName, employeeInitials } from './employee-badge.logic';

@Component({
  selector: 'mifosx-employee-badge',
  templateUrl: './employee-badge.component.html',
  styleUrls: ['./employee-badge.component.scss']
})
export class EmployeeBadgeComponent {
  @Input() firstName: string;
  @Input() lastName: string;
  @Input() displayName: string;
  @Input() color: string;
  @Input() staffId: number | string;
  @Input() prominent = false;

  open = false;

  constructor(private host: ElementRef<HTMLElement>) {}

  get initials(): string {
    return employeeInitials(this.firstName, this.lastName);
  }

  get fullName(): string {
    return employeeFullName(this.firstName, this.lastName, this.displayName);
  }

  get badgeColor(): string {
    return employeeBadgeColor(this.staffId, this.color);
  }

  get usesInk(): boolean {
    return employeeBadgeTextColor(this.badgeColor) === '#2A211C';
  }

  toggle(event: Event): void {
    event.stopPropagation();
    this.open = !this.open;
  }

  @HostListener('document:click', ['$event'])
  closeWhenTappedElsewhere(event: Event): void {
    if (!this.open) {
      return;
    }
    const target = event.target;
    if (target instanceof Node && this.host.nativeElement.contains(target)) {
      return;
    }
    this.open = false;
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    this.open = false;
  }
}
