<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function index()
    {
        return response()->json(User::orderBy('name')->paginate(20));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(['admin', 'staff'])],
        ]);
        $data['password'] = Hash::make($data['password']);
        $user = User::create($data);
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'user.created',
            'description' => "User {$user->email} created",
            'meta' => ['target_user_id' => $user->id],
        ]);
        return response()->json($user, 201);
    }

    public function update(Request $request, User $user)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => ['nullable', 'string', 'min:8'],
            'role' => ['sometimes', Rule::in(['admin', 'staff'])],
        ]);
        if (! empty($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']);
        }
        $user->update($data);
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'user.updated',
            'description' => "User {$user->email} updated",
            'meta' => ['target_user_id' => $user->id],
        ]);
        return response()->json($user);
    }

    public function destroy(Request $request, User $user)
    {
        if ($request->user()->id === $user->id) {
            return response()->json(['message' => 'You cannot delete your own account.'], 422);
        }
        $email = $user->email;
        $id = $user->id;
        $user->delete();
        ActivityLog::create([
            'user_id' => $request->user()->id,
            'action' => 'user.deleted',
            'description' => "User {$email} deleted",
            'meta' => ['target_user_id' => $id],
        ]);
        return response()->json(['message' => 'User deleted']);
    }
}
