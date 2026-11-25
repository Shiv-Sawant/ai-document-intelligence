import React from 'react'
import { Navigate, Route, Routes } from 'react-router'
import LoginPage from '../pages/LoginPage'
import DashboardPage from '../pages/DashboardPage'
import ProtectedRoute from './ProtectedRoute'
import RegisterPage from '../pages/RegisterPage'
import ChatPage from '../pages/ChatPage'

const AppRoutes = () => {
  return (
    <Routes>
      <Route path='/' element={<Navigate to='/login' replace />} />
      <Route path='/login' element={<LoginPage />} />
      <Route path='/register' element={<RegisterPage />} />

      <Route element={<ProtectedRoute />} >
        <Route path='/dashboard' element={<DashboardPage />} />
      <Route path='/chat' element={<ChatPage />} />
      <Route path='/chat/:conversationId' element={<ChatPage />} />
      </Route>

      <Route path='*' element={<Navigate to='/login' replace />} />
    </Routes>
  )
}

export default AppRoutes
