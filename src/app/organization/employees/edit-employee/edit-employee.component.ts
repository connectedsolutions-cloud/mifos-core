/** Angular Imports */
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { UntypedFormGroup, UntypedFormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';

/** Custom Services */
import { OrganizationService } from '../../organization.service';
import { SettingsService } from 'app/settings/settings.service';
import { Dates } from 'app/core/utils/dates';
import { MatCheckbox } from '@angular/material/checkbox';
import { STANDALONE_SHARED_IMPORTS } from 'app/standalone-shared.module';
import { EmployeeBadgeComponent } from '../../../shared/employee-badge/employee-badge.component';
import { EMPLOYEE_BADGE_COLORS, employeeBadgeColor } from '../../../shared/employee-badge/employee-badge.logic';

/**
 * Edit Employee Component.
 */
@Component({
  selector: 'mifosx-edit-employee',
  templateUrl: './edit-employee.component.html',
  styleUrls: ['./edit-employee.component.scss'],
  imports: [
    ...STANDALONE_SHARED_IMPORTS,
    MatCheckbox,
    EmployeeBadgeComponent
  ]
})
export class EditEmployeeComponent implements OnInit {
  /** Employee data. */
  employeeData: any;
  /** Minimum joining date allowed. */
  minDate = new Date(2000, 0, 1);
  /** Maximum joining date allowed. */
  maxDate = new Date();
  /** Employee form. */
  editEmployeeForm: UntypedFormGroup;
  /** Office data. */
  officeData: any;
  badgeColors = EMPLOYEE_BADGE_COLORS;

  /**
   * Retrieves the offices data from `resolve`.
   * @param {FormBuilder} formBuilder Form Builder.
   * @param {OrganizationService} organizationService Organization Service.
   * @param {SettingsService} settingsService Settings Service.
   * @param {ActivatedRoute} route Activated Route.
   * @param {Router} router Router for navigation.
   * @param {Dates} dateUtils Date Utils to format date.
   */
  constructor(
    private formBuilder: UntypedFormBuilder,
    private organizationService: OrganizationService,
    private settingsService: SettingsService,
    private route: ActivatedRoute,
    private router: Router,
    private dateUtils: Dates
  ) {
    this.route.data.subscribe((data: { employee: any; offices: any }) => {
      this.employeeData = data.employee;
      this.officeData = data.employee.allowedOffices;
    });
  }

  /**
   * Creates the edit employee form.
   */
  ngOnInit() {
    this.maxDate = this.settingsService.businessDate;
    this.createEditEmployeeForm();
  }

  /**
   * Creates the employee form.
   */
  createEditEmployeeForm() {
    // Handle multiple offices: use officeIds array if available, else fallback to single officeId
    const officeIds =
      this.employeeData.officeIds && this.employeeData.officeIds.length > 0
        ? this.employeeData.officeIds
        : this.employeeData.officeId
          ? [this.employeeData.officeId]
          : [];

    this.editEmployeeForm = this.formBuilder.group({
      officeIds: [
        officeIds,
        Validators.required
      ],
      firstname: [
        this.employeeData.firstname,
        [
          Validators.required,
          Validators.pattern('(^[A-z]).*')]
      ],
      lastname: [
        this.employeeData.lastname,
        [
          Validators.required,
          Validators.pattern('(^[A-z]).*')]
      ],
      isLoanOfficer: [this.employeeData.isLoanOfficer],
      mobileNo: [this.employeeData.mobileNo],
      isActive: [this.employeeData.isActive],
      joiningDate: [
        this.employeeData.joiningDate && new Date(this.employeeData.joiningDate),
        Validators.required
      ],
      badgeColor: [employeeBadgeColor(this.employeeData.id, this.employeeData.badgeColor)]
    });
  }

  /**
   * Submits the employee form and edits employee,
   * if successful redirects to the employee edited.
   */
  submit() {
    const editEmployeeFormData = this.editEmployeeForm.value;
    const locale = this.settingsService.language.code;
    const dateFormat = this.settingsService.dateFormat;
    const prevJoiningDate: Date = this.editEmployeeForm.value.joiningDate;
    if (editEmployeeFormData.joiningDate instanceof Date) {
      editEmployeeFormData.joiningDate = this.dateUtils.formatDate(prevJoiningDate, dateFormat);
    }

    // Handle officeIds array - send as officeIds array
    const officeIds = editEmployeeFormData.officeIds;
    const data: any = {
      firstname: editEmployeeFormData.firstname,
      lastname: editEmployeeFormData.lastname,
      isLoanOfficer: editEmployeeFormData.isLoanOfficer,
      mobileNo: editEmployeeFormData.mobileNo,
      isActive: editEmployeeFormData.isActive,
      joiningDate: editEmployeeFormData.joiningDate,
      badgeColor: editEmployeeFormData.badgeColor,
      dateFormat,
      locale
    };

    // Send officeIds array if available
    if (officeIds && Array.isArray(officeIds) && officeIds.length > 0) {
      data.officeIds = officeIds;
    } else if (officeIds && !Array.isArray(officeIds)) {
      // Handle single officeId value (should not happen with new form, but for safety)
      data.officeId = officeIds;
    }

    this.organizationService.updateEmployee(this.employeeData.id, data).subscribe((response: any) => {
      this.router.navigate(
        [
          '../../',
          response.resourceId
        ],
        { relativeTo: this.route }
      );
    });
  }
}
