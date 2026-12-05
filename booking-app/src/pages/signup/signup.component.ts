import { Component } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-signup',
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.scss']
})
export class SignUpComponent {
  signUpForm: FormGroup;
  errorMessage = '';
  isLoading = false;
  showPasswordWarning = false;
  passwordWarningMessage = '';

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    public router: Router
  ) {
    this.signUpForm = this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required]],
      age: [null, [Validators.required, this.ageValidator.bind(this)]],
      gender: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(8), this.passwordValidator.bind(this)]],
      confirmPassword: ['', [Validators.required]],
      terms: [false, Validators.requiredTrue]
    }, { validators: this.matchPasswords });
  }

  matchPasswords(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password');
    const confirmPassword = control.get('confirmPassword');
    
    if (!password || !confirmPassword) {
      return null;
    }
    
    return password.value === confirmPassword.value ? null : { mismatch: true };
  }

  ageValidator(control: AbstractControl): ValidationErrors | null {
    if (!control.value) {
      return { required: true };
    }
    const age = Number(control.value);
    if (isNaN(age)) {
      return { invalidNumber: true };
    }
    if (age < 18) {
      return { min: { min: 18, actual: age } };
    }
    if (age > 120) {
      return { max: { max: 120, actual: age } };
    }
    return null;
  }

  passwordValidator(control: AbstractControl): ValidationErrors | null {
    if (!control.value) {
      return null;
    }
    const password = control.value;
    const errors: any = {};
    
    if (password.length < 8) {
      errors.minLength = true;
    }
    if (!/[A-Z]/.test(password)) {
      errors.noUppercase = true;
    }
    if (!/[a-z]/.test(password)) {
      errors.noLowercase = true;
    }
    if (!/\d/.test(password)) {
      errors.noNumber = true;
    }
    if (!/[@$!%*?&]/.test(password)) {
      errors.noSpecialChar = true;
    }
    
    return Object.keys(errors).length > 0 ? errors : null;
  }

  getPasswordWarning(): string {
    const password = this.signUpForm.get('password')?.value || '';
    if (!password) return '';
    
    const warnings: string[] = [];
    
    if (password.length < 8) {
      warnings.push('Password must be at least 8 characters');
    }
    if (!/[A-Z]/.test(password)) {
      warnings.push('Include at least one uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      warnings.push('Include at least one lowercase letter');
    }
    if (!/\d/.test(password)) {
      warnings.push('Include at least one number');
    }
    if (!/[@$!%*?&]/.test(password)) {
      warnings.push('Include at least one special character (@$!%*?&)');
    }
    
    return warnings.join(', ');
  }

  hidePasswordWarning() {
    setTimeout(() => {
      this.showPasswordWarning = false;
    }, 200);
  }

  generateUsername(email: string, firstName: string, lastName: string): string {
    const base = email.split('@')[0] || `${firstName}${lastName}`.toLowerCase();
    return base.replace(/[^a-z0-9]/g, '');
  }

  onSubmit() {
    if (this.signUpForm.valid) {
      this.isLoading = true;
      this.errorMessage = '';

      const formValue = this.signUpForm.value;
      const username = this.generateUsername(formValue.email, formValue.firstName, formValue.lastName);

      const registerData = {
        name: `${formValue.firstName} ${formValue.lastName}`,
        username: username,
        email: formValue.email,
        mobile: formValue.phone.toString(),
        age: formValue.age ? parseInt(formValue.age) : null,
        gender: formValue.gender,
        password: formValue.password,
        profile: null
      };

      this.authService.register(registerData).subscribe({
        next: () => {
          this.isLoading = false;
          this.router.navigate(['/login']);
        },
        error: (error) => {
          this.isLoading = false;
          if (error.error?.message) {
            this.errorMessage = error.error.message;
          } else if (error.error?.error) {
            this.errorMessage = error.error.error;
          } else {
            this.errorMessage = 'Registration failed. Please try again.';
          }
        }
      });
    }
  }
}
