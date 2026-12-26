import 'package:flutter/material.dart';
import '../core/auth_state.dart';
import '../core/config.dart';
import '../core/theme.dart';
import '../core/widgets.dart';

class LoginScreen extends StatefulWidget {
  final AuthState auth;

  const LoginScreen({super.key, required this.auth});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  String _mode = 'login'; // login | otp | register | reset
  String _role = AppConfig.portal.isNotEmpty ? AppConfig.portal : 'parent';
  bool _busy = false;
  bool _otpSent = false;

  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _refCtrl = TextEditingController();

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _passwordCtrl.dispose();
    _otpCtrl.dispose();
    _refCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendOtp(String purpose) async {
    final email = _emailCtrl.text.trim();
    if (email.isEmpty) {
      showSnack(context, 'Enter your email first', isError: true);
      return;
    }
    setState(() => _busy = true);
    try {
      final res = await widget.auth.api.post('/auth/otp/request', {
        'email': email,
        'purpose': purpose,
      });
      setState(() => _otpSent = true);
      final devCode = res['dev_code']?.toString();
      if (mounted) {
        showSnack(
          context,
          devCode != null
              ? 'Dev OTP: $devCode (printed by server)'
              : (res['message']?.toString() ?? 'OTP sent'),
        );
      }
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _submit() async {
    setState(() => _busy = true);
    try {
      final portal = AppConfig.portal.isNotEmpty ? AppConfig.portal : _role;
      if (_mode == 'login') {
        await widget.auth.login(_emailCtrl.text, _passwordCtrl.text, portal: AppConfig.portal.isNotEmpty ? portal : null);
      } else if (_mode == 'otp') {
        await widget.auth.loginWithOtp(_emailCtrl.text, _otpCtrl.text, portal: AppConfig.portal.isNotEmpty ? portal : null);
      } else if (_mode == 'register') {
        await widget.auth.register(
          role: _role,
          name: _nameCtrl.text,
          email: _emailCtrl.text,
          phone: _phoneCtrl.text,
          password: _passwordCtrl.text,
          referralCode: _refCtrl.text,
        );
      } else if (_mode == 'reset') {
        await widget.auth.api.post('/auth/password/reset', {
          'email': _emailCtrl.text.trim(),
          'code': _otpCtrl.text.trim(),
          'password': _passwordCtrl.text,
        });
        if (mounted) {
          showSnack(context, 'Password reset. You can now sign in.');
          setState(() {
            _mode = 'login';
            _otpSent = false;
            _otpCtrl.clear();
          });
        }
      }
    } catch (e) {
      if (mounted) showSnack(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isLockedPortal = AppConfig.portal.isNotEmpty;
    final logoAsset = _role == 'tutor'
        ? 'assets/images/tutor_logo.png'
        : 'assets/images/parent_logo.png';

    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(20),
                      child: Image.asset(logoAsset, width: 72, height: 72),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    AppConfig.appTitle,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w800,
                      color: AppColors.ink,
                      letterSpacing: -0.6,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Verified home & online tutors near you',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.muted, fontSize: 14),
                  ),
                  const SizedBox(height: 24),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (!isLockedPortal && _mode == 'register') ...[
                            SegmentedButton<String>(
                              segments: const [
                                ButtonSegment(value: 'parent', label: Text('Parent')),
                                ButtonSegment(value: 'tutor', label: Text('Tutor')),
                              ],
                              selected: {_role},
                              onSelectionChanged: (s) => setState(() => _role = s.first),
                            ),
                            const SizedBox(height: 14),
                          ],
                          if (_mode == 'register') ...[
                            TextField(
                              controller: _nameCtrl,
                              textCapitalization: TextCapitalization.words,
                              decoration: const InputDecoration(labelText: 'Full name'),
                            ),
                            const SizedBox(height: 12),
                          ],
                          TextField(
                            controller: _emailCtrl,
                            keyboardType: TextInputType.emailAddress,
                            decoration: InputDecoration(
                              labelText: _mode == 'login' ? 'Email or phone' : 'Email',
                            ),
                          ),
                          const SizedBox(height: 12),
                          if (_mode == 'register') ...[
                            TextField(
                              controller: _phoneCtrl,
                              keyboardType: TextInputType.phone,
                              decoration: const InputDecoration(labelText: '10-digit mobile number'),
                            ),
                            const SizedBox(height: 12),
                          ],
                          if (_mode == 'otp' || _mode == 'reset') ...[
                            Row(
                              children: [
                                Expanded(
                                  child: TextField(
                                    controller: _otpCtrl,
                                    keyboardType: TextInputType.number,
                                    decoration: const InputDecoration(labelText: '6-digit code'),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(minimumSize: const Size(100, 50)),
                                  onPressed: _busy ? null : () => _sendOtp(_mode == 'otp' ? 'login' : 'reset'),
                                  child: Text(_otpSent ? 'Resend' : 'Get code'),
                                ),
                              ],
                            ),
                            const SizedBox(height: 12),
                          ],
                          if (_mode != 'otp') ...[
                            TextField(
                              controller: _passwordCtrl,
                              obscureText: true,
                              decoration: InputDecoration(
                                labelText: _mode == 'reset' ? 'New password' : 'Password',
                              ),
                            ),
                            const SizedBox(height: 12),
                          ],
                          if (_mode == 'register') ...[
                            TextField(
                              controller: _refCtrl,
                              decoration: const InputDecoration(labelText: 'Referral code (optional)'),
                            ),
                            const SizedBox(height: 12),
                          ],
                          const SizedBox(height: 4),
                          FilledButton(
                            onPressed: _busy ? null : _submit,
                            child: _busy
                                ? const SizedBox(
                                    width: 20,
                                    height: 20,
                                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                  )
                                : Text(
                                    _mode == 'login'
                                        ? 'Sign in'
                                        : _mode == 'otp'
                                            ? 'Verify & sign in'
                                            : _mode == 'register'
                                                ? 'Create account'
                                                : 'Reset password',
                                  ),
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            alignment: WrapAlignment.spaceBetween,
                            children: [
                              if (_mode != 'login')
                                TextButton(
                                  onPressed: () => setState(() => _mode = 'login'),
                                  child: const Text('Use password'),
                                ),
                              if (_mode == 'login')
                                TextButton(
                                  onPressed: () => setState(() => _mode = 'otp'),
                                  child: const Text('Email OTP login'),
                                ),
                              if (_mode == 'login')
                                TextButton(
                                  onPressed: () => setState(() => _mode = 'reset'),
                                  child: const Text('Forgot password?'),
                                ),
                              TextButton(
                                onPressed: () => setState(
                                  () => _mode = _mode == 'register' ? 'login' : 'register',
                                ),
                                child: Text(_mode == 'register' ? 'Have an account?' : 'Create account'),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
