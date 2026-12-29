package com.seranex.chat;

import android.os.Build;
import android.content.pm.PackageManager;
import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import java.math.BigDecimal;
import java.math.MathContext;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

public class CalculatorActivity extends AppCompatActivity {

    // Salted SHA-256 digest of the unlock code (never stored in plaintext)
    private static final String CODE_SALT = "seranex-calc-v1:";
    private static final String CODE_DIGEST_HEX =
        "1a86892cf7e634240732807b2b7f0676c9c035a5290945d92cb6883e3918fa28";

    private TextView tvExpression;
    private TextView tvDisplay;

    private String currentInput = "0";
    private BigDecimal storedValue = null;
    private String pendingOp = null;
    private boolean resetOnNextDigit = false;
    private boolean errorState = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_calculator);

        View root = findViewById(R.id.calc_root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            int side = dpToPx(14);
            v.setPadding(
                systemBars.left + side,
                systemBars.top + dpToPx(16),
                systemBars.right + side,
                systemBars.bottom + dpToPx(18)
            );
            return insets;
        });

        tvExpression = findViewById(R.id.tv_expression);
        tvDisplay = findViewById(R.id.tv_display);

        bindDigit(R.id.btn_0, "0");
        bindDigit(R.id.btn_1, "1");
        bindDigit(R.id.btn_2, "2");
        bindDigit(R.id.btn_3, "3");
        bindDigit(R.id.btn_4, "4");
        bindDigit(R.id.btn_5, "5");
        bindDigit(R.id.btn_6, "6");
        bindDigit(R.id.btn_7, "7");
        bindDigit(R.id.btn_8, "8");
        bindDigit(R.id.btn_9, "9");

        bindOperator(R.id.btn_add, "+");
        bindOperator(R.id.btn_subtract, "−");
        bindOperator(R.id.btn_multiply, "×");
        bindOperator(R.id.btn_divide, "÷");

        findViewById(R.id.btn_dot).setOnClickListener(v -> onDot());
        findViewById(R.id.btn_clear).setOnClickListener(v -> resetAll());
        findViewById(R.id.btn_backspace).setOnClickListener(v -> onBackspace());
        findViewById(R.id.btn_sign).setOnClickListener(v -> onToggleSign());
        findViewById(R.id.btn_percent).setOnClickListener(v -> onPercent());
        findViewById(R.id.btn_equals).setOnClickListener(v -> onEquals());

        updateDisplay();

        NotificationHelper.initChannel(this);
        NotificationPollService.start(this);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 101);
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        resetAll();
        NotificationPollService.start(this);
    }

    private void bindDigit(int id, String digit) {
        Button button = findViewById(id);
        button.setOnClickListener(v -> onDigit(digit));
    }

    private void bindOperator(int id, String op) {
        Button button = findViewById(id);
        button.setOnClickListener(v -> onOperator(op));
    }

    private void onDigit(String digit) {
        if (errorState || resetOnNextDigit) {
            currentInput = digit;
            resetOnNextDigit = false;
            errorState = false;
        } else if ("0".equals(currentInput)) {
            currentInput = digit;
        } else if ("-0".equals(currentInput)) {
            currentInput = "-" + digit;
        } else if (currentInput.length() < 15) {
            currentInput += digit;
        }
        updateDisplay();
    }

    private void onDot() {
        if (errorState || resetOnNextDigit) {
            currentInput = "0.";
            resetOnNextDigit = false;
            errorState = false;
        } else if (!currentInput.contains(".")) {
            currentInput += ".";
        }
        updateDisplay();
    }

    private void onBackspace() {
        if (errorState) {
            resetAll();
            return;
        }
        if (resetOnNextDigit) {
            currentInput = "0";
            resetOnNextDigit = false;
        } else if (currentInput.length() <= 1 || ("-".equals(currentInput.substring(0, 1)) && currentInput.length() == 2)) {
            currentInput = "0";
        } else {
            currentInput = currentInput.substring(0, currentInput.length() - 1);
        }
        updateDisplay();
    }

    private void onToggleSign() {
        if (errorState || "0".equals(currentInput)) return;
        if (currentInput.startsWith("-")) {
            currentInput = currentInput.substring(1);
        } else {
            currentInput = "-" + currentInput;
        }
        updateDisplay();
    }

    private void onPercent() {
        if (errorState) return;
        try {
            BigDecimal val = new BigDecimal(currentInput).divide(new BigDecimal("100"), MathContext.DECIMAL64);
            currentInput = formatNumber(val);
            resetOnNextDigit = true;
            updateDisplay();
        } catch (Exception e) {
            showError();
        }
    }

    private void onOperator(String op) {
        if (errorState) return;
        try {
            BigDecimal current = new BigDecimal(currentInput);
            if (storedValue != null && pendingOp != null && !resetOnNextDigit) {
                storedValue = compute(storedValue, current, pendingOp);
                currentInput = formatNumber(storedValue);
            } else {
                storedValue = current;
            }
            pendingOp = op;
            resetOnNextDigit = true;
            tvExpression.setText(formatNumber(storedValue) + " " + pendingOp);
            tvDisplay.setText(currentInput);
        } catch (Exception e) {
            showError();
        }
    }

    private void onEquals() {
        if (errorState) {
            resetAll();
            return;
        }

        // Open main app only when the entered value matches the salted SHA-256 digest
        if (pendingOp == null && isUnlockCode(currentInput)) {
            resetAll();
            Intent intent = new Intent(this, MainActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            startActivity(intent);
            return;
        }

        if (storedValue == null || pendingOp == null) {
            resetOnNextDigit = true;
            return;
        }

        try {
            BigDecimal right = new BigDecimal(currentInput);
            String expr = formatNumber(storedValue) + " " + pendingOp + " " + formatNumber(right) + " =";
            BigDecimal result = compute(storedValue, right, pendingOp);
            tvExpression.setText(expr);
            currentInput = formatNumber(result);
            storedValue = null;
            pendingOp = null;
            resetOnNextDigit = true;
            tvDisplay.setText(currentInput);
        } catch (Exception e) {
            showError();
        }
    }

    private BigDecimal compute(BigDecimal a, BigDecimal b, String op) {
        switch (op) {
            case "+":
                return a.add(b, MathContext.DECIMAL64);
            case "−":
                return a.subtract(b, MathContext.DECIMAL64);
            case "×":
                return a.multiply(b, MathContext.DECIMAL64);
            case "÷":
                if (b.compareTo(BigDecimal.ZERO) == 0) {
                    throw new ArithmeticException("Division by zero");
                }
                return a.divide(b, MathContext.DECIMAL64);
            default:
                return b;
        }
    }

    private boolean isUnlockCode(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] actual = md.digest((CODE_SALT + input).getBytes(StandardCharsets.UTF_8));
            byte[] expected = hexToBytes(CODE_DIGEST_HEX);
            return MessageDigest.isEqual(actual, expected);
        } catch (Exception e) {
            return false;
        }
    }

    private byte[] hexToBytes(String hex) {
        int len = hex.length();
        byte[] data = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            data[i / 2] = (byte) ((Character.digit(hex.charAt(i), 16) << 4)
                + Character.digit(hex.charAt(i + 1), 16));
        }
        return data;
    }

    private String formatNumber(BigDecimal num) {
        if (num == null) return "0";
        BigDecimal normalized = num.stripTrailingZeros();
        if (normalized.compareTo(BigDecimal.ZERO) == 0) {
            return "0";
        }
        return normalized.toPlainString();
    }

    private void showError() {
        currentInput = "Error";
        storedValue = null;
        pendingOp = null;
        resetOnNextDigit = true;
        errorState = true;
        tvExpression.setText("");
        tvDisplay.setText(currentInput);
    }

    private void resetAll() {
        currentInput = "0";
        storedValue = null;
        pendingOp = null;
        resetOnNextDigit = false;
        errorState = false;
        if (tvExpression != null) tvExpression.setText("");
        updateDisplay();
    }

    private void updateDisplay() {
        if (tvDisplay != null) tvDisplay.setText(currentInput);
    }

    private int dpToPx(int dp) {
        return Math.round(dp * getResources().getDisplayMetrics().density);
    }
}
